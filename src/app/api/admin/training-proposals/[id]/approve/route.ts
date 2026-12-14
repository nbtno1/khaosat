import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logActionFromRequest } from "@/lib/audit-logger";
import { proposalIdSchema } from "@/lib/validations/training-proposal.schema";
import { TrainingProposalService } from "@/services/training-proposal.service";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const access = await authorizeAdmin(req, "proposals", "PATCH");
  if (!access.ok) return access.response;

  const { role, userId, username, fullName } = access.session;
  if (role !== "TECHNICAL_ADMIN" && role !== "SCHOOL_VIEWER") {
    return NextResponse.json({ success: false, error: "Tài khoản không có quyền duyệt." }, { status: 403 });
  }
  const { id } = await params;
  const payload = z.object({ updatedAt: z.string().datetime() }).safeParse(await req.json().catch(() => null));
  if (!proposalIdSchema.safeParse(id).success || !payload.success) {
    return NextResponse.json({ success: false, error: "Vui lòng tải phiên bản đề xuất cần duyệt." }, { status: 400 });
  }
  try {
    const proposal = await TrainingProposalService.approveProposal(id, fullName || username, {
      userId, role, expectedUpdatedAt: new Date(payload.data.updatedAt),
    });
    await logActionFromRequest(req, { action: "PROPOSAL_APPROVE", module: "TRAINING_PROPOSAL", description: "Duyệt bản đề xuất đào tạo", targetResource: "TrainingProposal", targetId: id });
    return NextResponse.json({ success: true, data: proposal });
  } catch {
    return NextResponse.json({ success: false, error: "Đề xuất đã thay đổi, đã được duyệt hoặc không còn tồn tại. Vui lòng tải lại." }, { status: 409 });
  }
}
