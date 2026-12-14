import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { reportScope } from "@/lib/report-scope";
import { publishProgress } from "@/services/admin-report.service";
import { ProgressMonitoringService } from "@/services/progress-monitoring.service";
import { resolvePublicOrigin } from "@/lib/request-origin";
import QRCode from "qrcode";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "progress", "GET");
  if (!access.ok) return access.response;

  let scope;
  try {
    scope = await reportScope(request, access.session);
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Bộ lọc không hợp lệ",
    }, { status: 403 });
  }

  try {
    const { provinceCode, campaignId, campaignIds } = scope.filter;
    const summary = await ProgressMonitoringService.getSummary(provinceCode, campaignId ? [campaignId] : campaignIds);
    if (summary.unitSurveyKit) {
      const kit = summary.unitSurveyKit;
      kit.surveyUrl = new URL(kit.surveyUrl, resolvePublicOrigin(request)).href;
      kit.qrCodeDataUrl = await QRCode.toDataURL(kit.surveyUrl, { width: 300, margin: 2 });
    }
    const data = access.session.role === "TECHNICAL_ADMIN" ? summary : publishProgress(summary, scope.label);
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      success: false,
      error: "Chưa tải được tiến độ từ cơ sở dữ liệu.",
    }, { status: 503 });
  }
}
