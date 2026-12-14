import { checkSurveyWindow } from "@/lib/survey-window";
import { Campaign } from "@/models/Campaign";
import { connectToDatabase } from "@/lib/db";
import { SurveyResponse } from "@/models/SurveyResponse";
import { Province } from "@/models/Province";
import { Commune } from "@/models/Commune";
import { SurveyLink, SurveyLinkStatus } from "@/models/SurveyLink";
import provinceCatalog from "@/data/real-provinces.json";


export type DeploymentStatus = "SURVEYING" | "CLOSED" | "NOT_STARTED";

export interface ProvinceProgressItem {
  provinceCode: string;
  provinceName: string;
  targetRespondents: number;
  totalSubmissions: number;
  validSubmissions: number;
  communesSurveyed: number;
  totalCommunes: number;
  communeCoverageRate: number;
  completionRate: number;
  status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED";
  deploymentStatus: DeploymentStatus;
  surveyToken: string;
}

export interface TopProvinceSummaryItem {
  code: string;
  name: string;
  submissions: number;
  validSubmissions: number;
  communesSurveyed: number;
  totalCommunes: number;
  communeCoverageRate: number;
  target?: number;
  rate?: number;
}

export interface SampleQualitySummary {
  eligible: number;
  outOfScope: number;
  pending: number;
  excluded: number;
}

export interface AgencyDistributionItem {
  code: string;
  name: string;
  count: number;
}

export interface UnitSurveyKit {
  provinceCode: string;
  provinceName: string;
  token: string;
  surveyUrl: string;
  qrCodeDataUrl?: string;
  status: SurveyLinkStatus;
}

export interface CommuneProgressItem {
  communeCode: string;
  name: string;
  type: string;
  totalSubmissions: number;
  validSubmissions: number;
}

export interface ProgressSummary {
  totalTarget: number;
  totalSubmissions: number;
  totalValid: number;
  totalPendingReview: number;
  totalExcluded: number;
  totalCommunesSurveyed: number;
  totalCommunesNationwide: number;
  activeProvincesCount: number;
  totalProvincesCount: number;
  nationalCompletionRate: number;
  sampleQuality: SampleQualitySummary;
  agencyDistribution: AgencyDistributionItem[];
  provinces: ProvinceProgressItem[];
  dailyTimeline: Array<{ date: string; submissions: number; cumulative: number }>;
  topProvinces: TopProvinceSummaryItem[];
  unitSurveyKit?: UnitSurveyKit | null;
  communeBreakdown?: CommuneProgressItem[];
}

export class ProgressMonitoringService {
  static getProvincesList() {
    return provinceCatalog.dong.map(p => ({code:p.ma_tinh,name:p.ten_day_du}));
  }

  static async getSummary(provinceCode?: string, campaignIds?: string[]): Promise<ProgressSummary> {
    await connectToDatabase();
    const campaignFilter = campaignIds ? { campaignId: { $in: campaignIds } } : {};

    const [plans,catalog, currentLinks, communeGroups, responses, singleProvinceCommunes] =
      await Promise.all([
        Campaign.find(campaignIds ? {_id:{$in:campaignIds}} : {status:{$in:["OPEN","CLOSED"]}}).select("participatingProvinces status startDate endDate").lean(),
        Province.find({ isActive: true, ...(provinceCode ? { provinceCode } : {}) }).lean(),
        SurveyLink.find({ ...campaignFilter, ...(provinceCode ? { provinceCode } : {}) })
          .sort({ updatedAt: -1 }).lean(),
        Commune.aggregate([
          { $match: { isActive: true, ...(provinceCode ? { provinceCode } : {}) } },
          { $group: { _id: "$provinceCode", count: { $sum: 1 } } },
        ]),
        SurveyResponse.find({ ...campaignFilter, ...(provinceCode ? { "part1.provinceCode": provinceCode } : {}) }).lean(),
        provinceCode
          ? Commune.find({ isActive: true, provinceCode })
            .select("communeCode name type")
            .sort({ communeCode: 1 })
            .lean()
          : Promise.resolve(null),
      ]);

    const communeCountByProv = new Map<string, number>();
    let totalCommunesFromCatalog = 0;
    for (const cg of communeGroups) {
      if (cg._id) {
        communeCountByProv.set(String(cg._id), Number(cg.count) || 0);
        totalCommunesFromCatalog += Number(cg.count) || 0;
      }
    }

    const provinces = catalog.map((p) => {
      const commCount = communeCountByProv.get(p.provinceCode) || p.communeCount || 0;
      return {
        code: p.provinceCode,
        name: p.fullName || p.name,
        target: plans.reduce((sum,c)=>sum+(c.participatingProvinces.find(t=>t.provinceCode===p.provinceCode)?.targetRespondents||0),0),
        communeCount: commCount,
      };
    });

    const TOTAL_COMMUNES_NATIONWIDE =
      totalCommunesFromCatalog || provinces.reduce((sum, p) => sum + p.communeCount, 0);

    const planById=new Map(plans.map(p=>[String(p._id),p]));
    const receiving=(l:(typeof currentLinks)[number])=>checkSurveyWindow(planById.get(String(l.campaignId)),l).ok;
    const linkByProv = new Map<string, (typeof currentLinks)[number]>();
    for (const link of currentLinks) {
      if (planById.has(String(link.campaignId)) && (!linkByProv.has(link.provinceCode) || (!receiving(linkByProv.get(link.provinceCode)!) && receiving(link)))) {
        linkByProv.set(link.provinceCode, link);
      }
    }



    // Xác định các nhóm businessHash thực sự có >= 2 phiếu để đếm PENDING_REVIEW chuẩn xác
    const hashCountMap = new Map<string, number>();
    for (const r of responses) {
      const hk = `${String(r.campaignId)}:${r.businessHash}`;
      hashCountMap.set(hk, (hashCountMap.get(hk) || 0) + 1);
    }

    const provinceMap = new Map<
      string,
      { total: number; valid: number; communes: Set<string> }
    >();
    const communeStatsMap = new Map<string, { total: number; valid: number }>();

    let totalValid = 0;
    let eligibleCount = 0;
    let outOfScopeCount = 0;
    let totalPendingReview = 0;
    let totalExcluded = 0;
    const globalCommunes = new Set<string>();
    const dateMap = new Map<string, number>();
    const agencyMap = new Map<string, { code: string; name: string; count: number }>();

    for (const r of responses) {
      const pCode = r.part1?.provinceCode || "UNKNOWN";
      const cCode = r.part1?.communeCode || "UNKNOWN";
      const hk = `${String(r.campaignId)}:${r.businessHash}`;
      const groupSize = hashCountMap.get(hk) || 1;
      // Nếu bản ghi mồ côi (groupSize < 2) nhưng lỡ mang PENDING_REVIEW trong DB cũ, coi như VALID
      const status =
        r.reviewStatus === "PENDING_REVIEW" && groupSize < 2
          ? "VALID"
          : r.reviewStatus || "VALID";

      if (!provinceMap.has(pCode)) {
        provinceMap.set(pCode, { total: 0, valid: 0, communes: new Set() });
      }
      const pEntry = provinceMap.get(pCode)!;
      pEntry.total += 1;
      pEntry.communes.add(cCode);
      globalCommunes.add(`${pCode}_${cCode}`);

      const cStat = communeStatsMap.get(cCode) ?? { total: 0, valid: 0 };
      cStat.total += 1;

      if (status === "VALID") {
        totalValid += 1;
        pEntry.valid += 1;
        cStat.valid += 1;
        if (r.isOutOfScope) {
          outOfScopeCount += 1;
        } else {
          eligibleCount += 1;
        }

        const agCode = r.part1?.agencyCode || "OTHER";
        const agName = r.part1?.agencyName || "Cơ quan khác";
        const existingAg = agencyMap.get(agCode);
        if (existingAg) {
          existingAg.count += 1;
        } else {
          agencyMap.set(agCode, { code: agCode, name: agName, count: 1 });
        }
      } else if (status === "PENDING_REVIEW") {
        totalPendingReview += 1;
      } else if (status === "EXCLUDED") {
        totalExcluded += 1;
      }

      communeStatsMap.set(cCode, cStat);

      const created = r.createdAt ? new Date(r.createdAt) : new Date();
      const isoDay = created.toISOString().slice(0, 10);
      dateMap.set(isoDay, (dateMap.get(isoDay) || 0) + 1);
    }

    const agencyDistribution = Array.from(agencyMap.values()).sort(
      (a, b) => b.count - a.count || a.code.localeCompare(b.code)
    );

    const provinceItems: ProvinceProgressItem[] = provinces.map((p) => {
      const entry = provinceMap.get(p.code);
      const total = entry?.total || 0;
      const valid = entry?.valid || 0;
      const communes = entry?.communes.size || 0;
      const totalCommunes = p.communeCount;
      const communeCoverageRate =
        totalCommunes > 0 ? Math.min(100, Math.round((communes / totalCommunes) * 1000) / 10) : 0;
      const rate = p.target ? Math.min(100, Math.round(total / p.target * 100)) : 0;

      let status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED" = "NOT_STARTED";
      if (rate >= 100) status = "COMPLETED";
      else if (total > 0) status = "IN_PROGRESS";

      const linkDoc = linkByProv.get(p.code);
      let deploymentStatus: DeploymentStatus = "NOT_STARTED";
      if (total > 0) {
        deploymentStatus =
          !linkDoc || !receiving(linkDoc) ? "CLOSED" : "SURVEYING";
      } else if (linkDoc && receiving(linkDoc)) {
        deploymentStatus = "SURVEYING";
      }

      return {
        provinceCode: p.code,
        provinceName: p.name,
        targetRespondents: p.target,
        totalSubmissions: total,
        validSubmissions: valid,
        communesSurveyed: communes,
        totalCommunes,
        communeCoverageRate,
        completionRate: rate,
        status,
        deploymentStatus,
        surveyToken: linkDoc?.token || "",
      };
    });

    const activeProvincesCount = provinceItems.filter((p) => p.totalSubmissions > 0).length;
    const totalProvincesCount = provinceItems.length;

    const sortedProvinces = [...provinceItems].sort(
      (a, b) =>
        b.totalSubmissions - a.totalSubmissions || a.provinceCode.localeCompare(b.provinceCode)
    );

    const topProvinces: TopProvinceSummaryItem[] = sortedProvinces
      .filter((p) => p.totalSubmissions > 0)
      .slice(0, 8)
      .map((p) => ({
        code: p.provinceCode,
        name: p.provinceName,
        submissions: p.totalSubmissions,
        validSubmissions: p.validSubmissions,
        communesSurveyed: p.communesSurveyed,
        totalCommunes: p.totalCommunes,
        communeCoverageRate: p.communeCoverageRate,
        target: p.targetRespondents,
        rate: p.completionRate,
      }));

    const sortedIsoDays = Array.from(dateMap.keys()).sort();
    const anchorIso =
      sortedIsoDays.length > 0
        ? sortedIsoDays[sortedIsoDays.length - 1]
        : new Date().toISOString().slice(0, 10);
    const anchorDate = new Date(`${anchorIso}T00:00:00.000Z`);
    const windowStart = new Date(anchorDate);
    windowStart.setUTCDate(anchorDate.getUTCDate() - 6);
    const windowStartIso = windowStart.toISOString().slice(0, 10);

    let cumulative = 0;
    for (const [day, count] of dateMap.entries()) {
      if (day < windowStartIso) cumulative += count;
    }

    const dailyTimeline: Array<{ date: string; submissions: number; cumulative: number }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(anchorDate);
      d.setUTCDate(anchorDate.getUTCDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const ddmm = `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
      const count = dateMap.get(iso) || 0;
      cumulative += count;
      dailyTimeline.push({
        date: ddmm,
        submissions: count,
        cumulative,
      });
    }

    const totalSubmissions = responses.length;
    const totalTarget = provinces.reduce((sum, p) => sum + (p.target), 0);
    const nationalRate = totalTarget > 0 ? Math.round((provinceItems.reduce((sum,item)=>sum+(item.targetRespondents?item.totalSubmissions:0),0) / totalTarget) * 100) : 0;

    let unitSurveyKit: UnitSurveyKit | null = null;
    if (provinceCode && provinces.length === 1) {
      const linkDoc = linkByProv.get(provinceCode);
      if (linkDoc) {
        unitSurveyKit = {
          provinceCode,
          provinceName: provinces[0].name,
          token: linkDoc.token,
          surveyUrl: `/khao-sat/${linkDoc.token}`,
          qrCodeDataUrl: linkDoc.qrCodeDataUrl,
          status: receiving(linkDoc) ? "ACTIVE" : "PAUSED",
        };
      }
    }

    const communeBreakdown: CommuneProgressItem[] | undefined = singleProvinceCommunes
      ? singleProvinceCommunes.map((c) => {
        const st = communeStatsMap.get(c.communeCode);
        return {
          communeCode: c.communeCode,
          name: c.name,
          type: c.type || "Xã",
          totalSubmissions: st?.total || 0,
          validSubmissions: st?.valid || 0,
        };
      })
      : undefined;

    return {
      totalTarget,
      totalSubmissions,
      totalValid,
      totalPendingReview,
      totalExcluded,
      totalCommunesSurveyed: globalCommunes.size,
      totalCommunesNationwide: TOTAL_COMMUNES_NATIONWIDE,
      activeProvincesCount,
      totalProvincesCount,
      nationalCompletionRate: nationalRate,
      sampleQuality: {
        eligible: eligibleCount,
        outOfScope: outOfScopeCount,
        pending: totalPendingReview,
        excluded: totalExcluded,
      },
      agencyDistribution,
      provinces: provinceItems,
      dailyTimeline,
      topProvinces,
      unitSurveyKit,
      communeBreakdown,
    };
  }
}
