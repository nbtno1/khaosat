import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { Campaign } from "@/models/Campaign";
import { SurveyLink } from "@/models/SurveyLink";
import type { PublishedCampaignLink } from "@/lib/campaign-overview";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "campaignOverview");
  if (!access.ok) return access.response;
  try {
    const campaigns = await Campaign.find({ status: { $in: ["OPEN", "CLOSED"] } })
      .select("_id code title schemaVersion startDate endDate status")
      .sort({ startDate: -1 })
      .lean();
    const data = campaigns.map(({ code, title, schemaVersion, startDate, endDate, status }) => ({ code, title, schemaVersion, startDate, endDate, status }));
    const headers = { "Cache-Control": "no-store" };
    if (request.nextUrl.searchParams.get("view") !== "participation") {
      return NextResponse.json({ success: true, data }, { headers });
    }
    const campaignCodes = new Map(campaigns.map(item => [String(item._id), item.code]));
    const records = await SurveyLink.find({ campaignId: { $in: campaigns.map(item => item._id) } })
      .select("campaignId provinceCode provinceName status -_id")
      .sort({ provinceCode: 1 })
      .lean();
    const links: PublishedCampaignLink[] = records.map(({ campaignId, provinceCode, provinceName, status }) => ({
      campaignCode: campaignCodes.get(String(campaignId)) ?? "", provinceCode, provinceName, status,
    }));
    return NextResponse.json({ success: true, data, links }, { headers });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được danh sách đợt khảo sát." }, { status: 503 });
  }
}
