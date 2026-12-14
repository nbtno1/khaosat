import { connectToDatabase } from "@/lib/db";
import { SurveyLink, ISurveyLink, SurveyLinkStatus } from "@/models/SurveyLink";
import { Campaign } from "@/models/Campaign";
import { SurveyResponse } from "@/models/SurveyResponse";
import QRCode from "qrcode";
import crypto from "crypto";
import provinceCatalog from "@/data/real-provinces.json";

import { surveyAvailability } from "@/lib/survey-window";

export interface ProvinceLinkItem {
  _id: string;
  provinceCode: string;
  provinceName: string;
  token: string;
  status: SurveyLinkStatus;
  campaignCode?: string;
  target?: number;
  availability?: ReturnType<typeof surveyAvailability>;
  openFrom?: string | null;
  openUntil?: string | null;
  qrCodeDataUrl?: string;
  surveyUrl: string;
  totalSubmissions: number;
  lastSubmissionAt?: string | null;
  updatedAt: string;
}

export interface CampaignLinksStats {
  totalLinks: number;
  activeLinks: number;
  pausedLinks: number;
  expiredLinks: number;
  totalSubmissions: number;
}

export class CampaignLinkService {
  /**
   * Lấy danh mục 34 tỉnh chuẩn
   */
  static getProvincesList() {
    return provinceCatalog.dong.map(p => ({code:p.ma_tinh,name:p.ten_day_du}));
  }

  static async getLinksOverview(baseUrl: string) {
    await connectToDatabase(); // Read-only GET: provisioning is performed by explicit seed/setup.

    const [links, submissionStats, campaigns] = await Promise.all([
      SurveyLink.find().sort({ provinceCode: 1 }).lean(),
      SurveyResponse.aggregate([
        {
          $group: {
            _id: "$linkId",
            total: { $sum: 1 },
            lastSubmission: { $max: "$createdAt" },
          },
        },
      ]),
      Campaign.find().select("_id code status startDate endDate participatingProvinces").lean(),
    ]);

    const statMap = new Map<string, { total: number; lastSubmission?: Date }>();
    for (const s of submissionStats) {
      statMap.set(String(s._id), { total: s.total, lastSubmission: s.lastSubmission });
    }
    const campaignById = new Map(campaigns.map(c => [String(c._id), c]));

    let activeLinks = 0;
    let pausedLinks = 0;
    let expiredLinks = 0;
    let totalSubmissions = 0;

    const items: ProvinceLinkItem[] = await Promise.all(links.map(async l => {
      const liveStat = statMap.get(String(l._id));
      const count = liveStat?.total ?? 0;
      const lastAt = liveStat?.lastSubmission;
      const campaign = campaignById.get(String(l.campaignId));
      const availability = surveyAvailability(campaign, l);
      const surveyUrl = baseUrl + "/khao-sat/" + encodeURIComponent(l.token);

      totalSubmissions += count;
      if (availability.status === "ACTIVE") activeLinks++;
      else if (availability.status === "PAUSED") pausedLinks++;
      else if (availability.status === "EXPIRED") expiredLinks++;

      return {
        _id: l._id.toString(),
        provinceCode: l.provinceCode,
        provinceName: l.provinceName,
        token: l.token,
        status: l.status,
        campaignCode: campaign?.code,
        target: campaign?.participatingProvinces?.find(p=>p.provinceCode===l.provinceCode)?.targetRespondents ?? 0,
        availability,
        openFrom: l.openFrom ? new Date(l.openFrom).toISOString() : null,
        openUntil: l.openUntil ? new Date(l.openUntil).toISOString() : null,
        qrCodeDataUrl: await QRCode.toDataURL(surveyUrl, { width: 300, margin: 2 }),
        surveyUrl,
        totalSubmissions: count,
        lastSubmissionAt: lastAt ? new Date(lastAt).toISOString() : null,
        updatedAt: l.updatedAt ? new Date(l.updatedAt).toISOString() : new Date().toISOString(),
      };
    }));

    const stats: CampaignLinksStats = {
      totalLinks: items.length,
      activeLinks,
      pausedLinks,
      expiredLinks,
      totalSubmissions,
    };

    return { items, stats };
  }

  /**
   * Cập nhật trạng thái liên kết (ACTIVE, PAUSED, EXPIRED)
   */
  static async updateLinkStatus(token: string, newStatus: SurveyLinkStatus): Promise<ISurveyLink> {
    await connectToDatabase();

    const link = await SurveyLink.findOne({ token });
    if (!link) {
      throw new Error(`Không tìm thấy liên kết với token: ${token}`);
    }

    const campaign=await Campaign.findById(link.campaignId).lean();
    if (!campaign || (campaign.openingUntil && campaign.openingUntil>new Date()) ||
        (newStatus==="ACTIVE" && (campaign.status!=="OPEN" || link.status==="EXPIRED"))) {
      throw Error("Hãy mở đợt và chọn địa bàn trước khi bật liên kết.");
    }
    link.status = newStatus;
    await link.save();
    return link;
  }

  /**
   * Đổi mã Token bảo mật (Rotate Token) khi liên kết bị lộ
   * Tự động sinh mã QR mới và bảo toàn toàn bộ phiếu đã nộp
   */
  static async rotateToken(oldToken: string, baseUrl: string): Promise<ProvinceLinkItem> {
    await connectToDatabase();

    const link = await SurveyLink.findOne({ token: oldToken });
    if (!link) {
      throw new Error(`Không tìm thấy liên kết với token: ${oldToken}`);
    }

    const newToken = crypto.randomBytes(24).toString("hex");
    const newSurveyUrl = baseUrl + "/khao-sat/" + newToken;
    const newQrCode = await QRCode.toDataURL(newSurveyUrl, {
      width: 300,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
    });

    link.token = newToken;
    link.qrCodeDataUrl = newQrCode;
    await link.save();

    return {
      _id: link._id.toString(),
      provinceCode: link.provinceCode,
      provinceName: link.provinceName,
      token: link.token,
      status: link.status,
      qrCodeDataUrl: link.qrCodeDataUrl,
      surveyUrl: newSurveyUrl,
      totalSubmissions: link.totalSubmissions || 0,
      lastSubmissionAt: link.lastSubmissionAt ? new Date(link.lastSubmissionAt).toISOString() : null,
      updatedAt: new Date().toISOString(),
    };
  }
}
