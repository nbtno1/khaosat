import {z} from "zod";
import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { reportScope } from "@/lib/report-scope";
import { logActionFromRequest } from "@/lib/audit-logger";
import { archiveReport, listReportArchives } from "@/services/report-archive.service";

export async function GET(req: NextRequest) {
  const access = await authorizeAdmin(req, "reportArchives", "GET");
  if (!access.ok) return access.response;
  try {
    const query = z.object({page:z.coerce.number().int().min(1).max(100000).default(1),campaign:z.string().trim().max(200).optional(),province:z.string().regex(/^([0-9]{2})?$/).optional(),date:z.union([z.literal(""),z.string().date()]).optional()}).safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if(!query.success)return NextResponse.json({success:false,error:"Kiểm tra tên đợt, mã tỉnh và ngày."},{status:400});
    const {page,campaign,province,date}=query.data;
    const rows=await listReportArchives(page,campaign,province,date);
    return NextResponse.json({ success: true, data: rows.slice(0,20),more:rows.length>20 }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa đọc được kho báo cáo." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const access = await authorizeAdmin(req, "reportArchives", "POST");
  if (!access.ok) return access.response;
  let scope: Awaited<ReturnType<typeof reportScope>>;
  try {
    scope = await reportScope(req, access.session);
  } catch {
    return NextResponse.json({ success: false, error: "Bộ lọc kỳ báo cáo không hợp lệ." }, { status: 400 });
  }
  try {
    const archive = await archiveReport(scope, access.session.userId);
    await logActionFromRequest(req, {
      action: "REPORT_ARCHIVE_CREATE", module: "ANALYTICS",
      description: "Lưu kỳ báo cáo B1–B6 và căn cứ phiếu", targetId: archive.id, details: scope.filter,
    });
    return NextResponse.json({ success: true, data: archive }, { status: 201 });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa lưu được kỳ báo cáo. Vui lòng thử lại." }, { status: 503 });
  }
}
