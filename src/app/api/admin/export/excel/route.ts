import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { reportScope } from "@/lib/report-scope";
import { logActionFromRequest } from "@/lib/audit-logger";
import { runReport } from "@/services/report-queue";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "export", "GET");
  if (!access.ok) return access.response;
  let scope: Awaited<ReturnType<typeof reportScope>>;
  try {
    scope = await reportScope(request, access.session);
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Bộ lọc không hợp lệ." }, { status: 403 });
  }
  try {
    const params = request.nextUrl.searchParams;
    const protect = access.session.role !== "TECHNICAL_ADMIN" ||
      params.get("visibility") === "protected" || params.get("mode") === "LOCAL_CONFIDENTIAL";
    const result = await runReport({ scope, protect, format: "excel", technical: access.session.role === "TECHNICAL_ADMIN" });
    if (typeof result !== "string") throw new Error("Excel unavailable");
    const buffer = Buffer.from(result, "base64");
    await logActionFromRequest(request, {
      action: "EXPORT_EXCEL", module: "ANALYTICS", description: "Xuất báo cáo B1–B6",
      details: { ...scope.filter, mode: protect ? "LOCAL_CONFIDENTIAL" : "INTERNAL" },
    });
    const date = new Date().toISOString().slice(0, 10);
    const filename = "Bao_cao_B1_B6_" + (protect ? "Bao_ve_" : "Noi_bo_") + date + ".xlsx";
    return new NextResponse(new Uint8Array(buffer), { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="' + filename + '"',
      "Cache-Control": "no-store",
    } });
  } catch {
    return NextResponse.json({ success: false, error: "Không thể tạo báo cáo Excel. Vui lòng thử lại." }, { status: 503 });
  }
}
