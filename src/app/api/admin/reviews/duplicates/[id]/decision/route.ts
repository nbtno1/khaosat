import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdmin } from "@/lib/admin-access";
import { logActionFromRequest } from "@/lib/audit-logger";
import { DuplicateDetectionService, DuplicateDecisionError } from "@/services/duplicate-detection.service";

const idSchema = z.string().regex(/^[a-f0-9]{24}$/i);
const decisionSchema = z.object({
  decision: z.enum(["VALID", "EXCLUDED"]),
  reason: z.string().trim().min(1).max(500),
  expectedRevision: z.number().int().nonnegative(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await authorizeAdmin(request, "duplicateDecision", "PATCH");
  if (!access.ok) return access.response;
  const { role, userId } = access.session;
  if (role !== "SCHOOL_VIEWER" && role !== "TECHNICAL_ADMIN") {
    return NextResponse.json({ success: false, error: { message: "Tài khoản không có quyền thẩm tra." } }, { status: 403 });
  }

  const id = idSchema.safeParse((await params).id);
  const input = decisionSchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !input.success) {
    return NextResponse.json({ success: false, error: { message: "Chọn phiếu, quyết định và nhập lý do hợp lệ." } }, { status: 400 });
  }

  try {
    const { decision, reason, expectedRevision } = input.data;
    const result = await DuplicateDetectionService.makeDecision(id.data, decision, reason, { id: userId, role }, expectedRevision);
    await logActionFromRequest(request, {
      action: result.override ? "REVIEW_DUPLICATE_OVERRIDE" : "REVIEW_DUPLICATE_DECISION",
      module: "DUPLICATES",
      description: result.override ? "Cục sửa quyết định thẩm tra phiếu nghi trùng" : "Chốt quyết định thẩm tra phiếu nghi trùng",
      targetResource: "SurveyResponse",
      targetId: id.data,
      details: { previousStatus: result.entry.previousStatus, decision, reason, revision: result.revision },
    });
    return NextResponse.json({ success: true, data: { status: decision, revision: result.revision } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof DuplicateDecisionError) {
      return NextResponse.json({ success: false, error: { message: error.message } }, { status: error.status });
    }
    return NextResponse.json({ success: false, error: { message: "Chưa lưu được quyết định. Vui lòng tải lại và kiểm tra." } }, { status: 503 });
  }
}
