import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { reportScope } from "@/lib/report-scope";
import { ReportVersionError } from "@/services/analytics-aggregation.service";
import { runReport } from "@/services/report-queue";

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
    const query = request.nextUrl.searchParams;
    const requestedProtected = query.get("visibility") === "protected";
    const useRawContract = technical && !requestedProtected && query.get("view") !== "workspace";
    const protect = !technical || requestedProtected;
    const data = await runReport({ scope, protect, technical, format: useRawContract ? "raw" : "tables" });
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ReportVersionError) return NextResponse.json({ success: false, error: error.message }, { status: 409 });
    return NextResponse.json({ success: false, error: "Không thể tổng hợp dữ liệu. Vui lòng thử lại." }, { status: 503 });
  }
}
