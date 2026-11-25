import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { isIsolatedAdminDemo } from "@/lib/admin-demo-env";
import { DuplicateDetectionService } from "@/services/duplicate-detection.service";
import { publishPartition } from "@/services/admin-report.service";

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "duplicateOverview");
  if (!access.ok) return access.response;
  try {
    const stats = await DuplicateDetectionService.getDuplicateStats();
    const values = publishPartition([stats.pendingReview, stats.resolvedValid, stats.resolvedExcluded], !isIsolatedAdminDemo());
    const labels = ["Chờ rà soát", "Đã chấp nhận tính", "Đã loại khỏi tổng hợp"];
    return NextResponse.json({
      success: true,
      data: labels.map((label, index) => ({ label, value: values[index] })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được tình hình rà soát." }, { status: 503 });
  }
}
