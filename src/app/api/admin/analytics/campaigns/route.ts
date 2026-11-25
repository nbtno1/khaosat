import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { Campaign } from "@/models/Campaign";
import type { AnalyticsCampaign } from "@/lib/report-types";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "analytics", "GET");
  if (!access.ok) return access.response;

  try {
    const campaigns = await Campaign.find({ status: { $in: ["OPEN", "CLOSED"] } })
      .select("_id code title")
      .sort({ startDate: -1, code: 1 })
      .lean();
    const data: AnalyticsCampaign[] = campaigns.map(item => ({
      id: String(item._id), code: item.code, title: item.title,
    }));
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được các đợt khảo sát." }, { status: 503 });
  }
}
