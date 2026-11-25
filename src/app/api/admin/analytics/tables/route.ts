import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { isIsolatedAdminDemo } from "@/lib/admin-demo-env";
import { reportScope } from "@/lib/report-scope";
import { Campaign } from "@/models/Campaign";
import { AnalyticsAggregationService } from "@/services/analytics-aggregation.service";
import { publishAnalytics } from "@/services/admin-report.service";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "analytics", "GET");
  if (!access.ok) return access.response;

  let scope;
  try {
    scope = await reportScope(request, access.session);
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Bộ lọc không hợp lệ" },
      { status: 403 },
    );
  }

  try {
    const technical = access.session.role === "TECHNICAL_ADMIN";
    const campaignId = scope.filter.campaignId;
    if (!technical && campaignId && !(await Campaign.exists({ _id: campaignId, status: { $in: ["OPEN", "CLOSED"] } }))) {
      return NextResponse.json({ success: false, error: "Đợt khảo sát nằm ngoài phạm vi công bố." }, { status: 403 });
    }
    const query = request.nextUrl.searchParams;
    const requestedProtected = query.get("visibility") === "protected";
    const useRawContract = technical && !requestedProtected && query.get("view") !== "workspace";
    const protect = !isIsolatedAdminDemo() && (!technical || requestedProtected);
    const all = await AnalyticsAggregationService.generateAllTables(scope.filter);
    const data = useRawContract ? all : publishAnalytics(all, scope.label, protect, technical);
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Không thể tổng hợp dữ liệu. Vui lòng thử lại." }, { status: 503 });
  }
}
