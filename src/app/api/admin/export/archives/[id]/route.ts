import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { logActionFromRequest } from "@/lib/audit-logger";
import { readReportArchive } from "@/services/report-archive.service";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await authorizeAdmin(req, "reportArchives", "GET");
  if (!access.ok) return access.response;
  const { id } = await params;
  if (!/^[\da-f]{24}$/i.test(id)) return NextResponse.json({ success: false, error: "Mã kỳ báo cáo không hợp lệ." }, { status: 400 });
  try {
    const archive = await readReportArchive(id);
    if (!archive) return NextResponse.json({ success: false, error: "Không tìm thấy kỳ báo cáo." }, { status: 404 });
    await logActionFromRequest(req, { action: "REPORT_ARCHIVE_DOWNLOAD", module: "ANALYTICS", description: "Tải lại kỳ báo cáo đã lưu", targetId: id });
    return new NextResponse(archive.stream, { headers: {
      "Content-Type": "application/zip", "Content-Length": String(archive.length),
      "Content-Disposition": `attachment; filename="${archive.filename}"`, "Cache-Control": "no-store",
    } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được kỳ báo cáo." }, { status: 503 });
  }
}
