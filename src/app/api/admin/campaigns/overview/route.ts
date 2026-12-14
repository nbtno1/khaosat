import { randomBytes } from "node:crypto";
import { z } from "zod";
import { logActionFromRequest } from "@/lib/audit-logger";
import { Province } from "@/models/Province";
import { Commune } from "@/models/Commune";
import { SurveySchemaConfig } from "@/models/SurveySchemaConfig";
import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { Campaign } from "@/models/Campaign";
import { SurveyLink } from "@/models/SurveyLink";
import type { PublishedCampaignLink } from "@/lib/campaign-overview";
import { surveyAvailability } from "@/lib/survey-window";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "campaignOverview");
  if (!access.ok) return access.response;
  try {
    const admin = access.session.role === "TECHNICAL_ADMIN" && request.nextUrl.searchParams.get("manage") === "1";
    const campaigns = await Campaign.find({ status: { $in: admin ? ["DRAFT","OPEN","CLOSED"] : ["OPEN","CLOSED"] } })
      .select("_id code title schemaVersion startDate endDate status")
      .sort({ startDate: -1 })
      .lean();
    const data = campaigns.map(({ code, title, schemaVersion, startDate, endDate, status }) => ({ code, title, schemaVersion, startDate, endDate, status }));
    const headers = { "Cache-Control": "no-store" };
    if (request.nextUrl.searchParams.get("view") !== "participation") {
      const versions = admin ? await SurveySchemaConfig.distinct("version",{isApproved:true}) : [];
      return NextResponse.json({ success: true, data, versions }, { headers });
    }
    const campaignById = new Map(campaigns.map(item => [String(item._id), item]));
    const records = await SurveyLink.find({ campaignId: { $in: campaigns.map(item => item._id) } })
      .select("campaignId provinceCode provinceName status openFrom openUntil -_id")
      .sort({ provinceCode: 1 })
      .lean();
    const links: PublishedCampaignLink[] = records.map(link => {
      const campaign = campaignById.get(String(link.campaignId));
      return {
        campaignCode: campaign?.code ?? "", provinceCode: link.provinceCode, provinceName: link.provinceName,
        status: link.status, availability: surveyAvailability(campaign, link),
      };
    });
    return NextResponse.json({ success: true, data, links }, { headers });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được danh sách đợt khảo sát." }, { status: 503 });
  }
}

const schedule = z.object({
  code: z.string().trim().min(1).max(64),
  startDate: z.string().datetime({ offset: true }),
  endDate: z.string().datetime({ offset: true }),
});
const creation = schedule.extend({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{0,39}$/),
  title: z.string().trim().min(3).max(200),
  schemaVersion: z.string().trim().min(1).max(50),
});
const change = schedule.extend({
  status: z.enum(["DRAFT","OPEN","CLOSED"]).optional(),
  selected: z.array(z.string().regex(/^\d{2}$/)).min(1).max(100).optional(),
  targets: z.record(z.string().regex(/^\d{2}$/), z.number().int().min(0).max(1000000)).optional(),
});
const fail = (error: string, status = 400) => NextResponse.json({success:false,error},{status});

export async function POST(request: NextRequest) {
  const access = await authorizeAdmin(request,"campaigns","POST");
  if (!access.ok) return access.response;
  const parsed = creation.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Kiểm tra mã đợt, tên, bộ phiếu và lịch.");
  const input = parsed.data;
  if (Date.parse(input.endDate) <= Date.parse(input.startDate)) return fail("Giờ đóng phải sau giờ mở.");
  try {
    const [approved, catalog, groups] = await Promise.all([
      SurveySchemaConfig.exists({version:input.schemaVersion,isApproved:true}),
      Province.find({isActive:true}).sort({provinceCode:1}).lean(),
      Commune.aggregate([{$match:{isActive:true}},{$group:{_id:"$provinceCode",count:{$sum:1}}}]),
    ]);
    if (!approved || !catalog.length || groups.length !== catalog.length ||
      catalog.some(p => !groups.some(g => g._id === p.provinceCode && g.count > 0))) {
      return fail("Kiểm tra lại bộ phiếu đã duyệt và danh mục tỉnh, xã.");
    }
    const participatingProvinces = catalog.map(p => ({
      provinceCode:p.provinceCode, provinceName:p.fullName || p.name, targetRespondents:0
    }));
    await Promise.all([Campaign.init(),SurveyLink.init()]);
    const draft = await Campaign.create({...input,participatingProvinces,status:"DRAFT",createdBy:access.session.userId});
    try {
      await SurveyLink.insertMany(participatingProvinces.map(({provinceCode,provinceName}) => ({
        campaignId:draft._id,provinceCode,provinceName,status:"PAUSED",isPilot:false,token:randomBytes(24).toString("hex")
      })));
    } catch (err) {
      await SurveyLink.deleteMany({campaignId:draft._id});
      await Campaign.deleteOne({_id:draft._id,status:"DRAFT"});
      throw err;
    }
    await logActionFromRequest(request,{action:"CAMPAIGN_CREATE",module:"CAMPAIGN",description:"Tạo đợt nháp "+input.code,targetId:String(draft._id)});
    return NextResponse.json({success:true,code:input.code},{status:201});
  } catch (e) {
    if (e instanceof Error && "code" in e && e.code === 11000) return fail("Mã đợt đã tồn tại.",409);
    return fail("Chưa tạo được đợt khảo sát.",503);
  }
}

export async function PATCH(request: NextRequest) {
  const access = await authorizeAdmin(request,"campaigns","PATCH");
  if (!access.ok) return access.response;
  const parsed = change.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Thông tin cập nhật không hợp lệ.");
  const {code,startDate,endDate,status,selected,targets} = parsed.data;
  if (Date.parse(endDate) <= Date.parse(startDate)) return fail("Giờ đóng phải sau giờ mở.");
  try {
    const current = await Campaign.findOne({code,status:{$ne:"ARCHIVED"}});
    if (!current) return fail("Không tìm thấy đợt.",404);
    const codes = new Set(current.participatingProvinces.map(p=>p.provinceCode));
    if (targets && Object.keys(targets).some(k=>!codes.has(k))) return fail("Chỉ tiêu ngoài địa bàn.");
    if (status === "DRAFT" && current.status !== "DRAFT") return fail("Đợt đã phát hành.");
    if (current.openingUntil && current.openingUntil > new Date()) return fail("Đợt đang mở. Vui lòng đợi.",409);
    if (status === "OPEN" && current.status !== "OPEN") {
      if (!selected || Date.parse(endDate) <= Date.now()) return fail("Chọn tỉnh và kiểm tra lại thời hạn mở.");
      const [active,links,approved] = await Promise.all([
        Province.find({isActive:true,provinceCode:{$in:selected}}).lean(),
        SurveyLink.find({campaignId:current._id}).lean(),
        SurveySchemaConfig.exists({version:current.schemaVersion,isApproved:true}),
      ]);
      if (!approved || links.length!==codes.size || active.length!==selected.length ||
          active.some(p=>!codes.has(p.provinceCode)||!links.some(l=>l.provinceCode===p.provinceCode &&
            l.provinceName===(p.fullName||p.name) && l.status!=="EXPIRED" &&
            Math.max(+new Date(startDate),l.openFrom?.getTime()??0)<Math.min(+new Date(endDate),l.openUntil?.getTime()??Infinity)))) {
        return fail("Bộ phiếu, địa bàn hoặc lịch tỉnh chưa khớp. Kiểm tra trước khi mở.",409);
      }
      // Change the links only while the campaign is closed. Failed opens stay closed.
      const held = await Campaign.updateOne({_id:current._id,updatedAt:current.updatedAt,status:current.status,$or:[{openingUntil:null},{openingUntil:{$lt:new Date()}}]},{$set:{openingUntil:new Date(Date.now()+60000)}});
      if (!held.matchedCount) return fail("Đợt vừa thay đổi. Hãy tải lại.",409);
      await SurveyLink.updateMany({campaignId:current._id,status:"ACTIVE",provinceCode:{$nin:selected}},{$set:{status:"PAUSED"}});
      await SurveyLink.updateMany({campaignId:current._id,status:"PAUSED",provinceCode:{$in:selected}},{$set:{status:"ACTIVE"}});
    }
    if (targets) for (const p of current.participatingProvinces) {
      if (targets[p.provinceCode] !== undefined) p.targetRespondents=targets[p.provinceCode];
    }
    current.startDate = new Date(startDate);
    current.endDate = new Date(endDate);
    if (status) current.status=status;
    const opening = status === "OPEN" && !!selected;
    const result = await Campaign.updateOne({_id:current._id,...(opening ? {openingUntil:{$gt:new Date()},status:{$in:["CLOSED","DRAFT"]}} : {updatedAt:current.updatedAt})},
      {$set:{status:current.status,startDate:current.startDate,endDate:current.endDate,participatingProvinces:current.participatingProvinces},$unset:{openingUntil:1}});
    if(!result.matchedCount) return fail("Đợt đã thay đổi. Hãy tải lại.",409);
    await logActionFromRequest(request,{action:"CAMPAIGN_CHANGE",module:"CAMPAIGN",targetId:String(current._id),
      description:"Cập nhật đợt "+code, details:{status,selected,startDate,endDate,targets}});
    return NextResponse.json({success:true,data:{code,status:current.status,startDate,endDate}});
  } catch { return fail("Chưa cập nhật được đợt. Hãy tải lại.",503); }
}
