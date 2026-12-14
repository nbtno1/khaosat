import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { TrainingProposalService } from "@/services/training-proposal.service";
import { logActionFromRequest } from "@/lib/audit-logger";
import { isPublishedProposal, publishProposal } from "@/lib/published-proposal";
import { proposalIdSchema, proposalWriteSchema } from "@/lib/validations/training-proposal.schema";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await authorizeAdmin(req, "proposals", "GET");
  if (!access.ok) return access.response;

  try {
    const { id } = await params;
    if (!proposalIdSchema.safeParse(id).success) return NextResponse.json({ success: false, error: "Mã đề xuất không hợp lệ." }, { status: 400 });
    const proposal = await TrainingProposalService.getProposalById(id);
    if (
      !proposal ||
      (access.session.role === "LOCAL_COORDINATOR" &&
        (!isPublishedProposal(proposal) || !access.session.assignedProvinceCodes.includes(proposal.provinceCode)))
    ) {
      return NextResponse.json({ success: false, error: "Không tìm thấy đề xuất." }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: access.session.role === "LOCAL_COORDINATOR" ? publishProposal(proposal) : proposal }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi nạp chi tiết đề xuất." },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await authorizeAdmin(req, "proposals", "PUT");
  if (!access.ok) return access.response;

  try {
    const session = access.session;
    if (
      session.role !== "TECHNICAL_ADMIN" &&
      session.role !== "SCHOOL_VIEWER" &&
      session.role !== "SYSTEM_ADMIN" &&
      session.role !== "CONTENT_ADMIN" &&
      session.role !== "REVIEWER"
    ) {
      return NextResponse.json({ success: false, error: "Không có quyền sửa đề xuất." }, { status: 403 });
    }

    const { id } = await params;
    const parsed = proposalWriteSchema.safeParse(await req.json().catch(() => null));
    if (!proposalIdSchema.safeParse(id).success || !parsed.success) {
      return NextResponse.json({ success: false, error: "Dữ liệu đề xuất không hợp lệ.", issues: parsed.success ? [] : parsed.error.issues }, { status: 400 });
    }
    const updated = await TrainingProposalService.updateProposal(id, parsed.data);

    await logActionFromRequest(req, {
      action: "PROPOSAL_UPDATE",
      module: "TRAINING_PROPOSAL",
      description: `Cập nhật Công văn Đề xuất Đào tạo ID: ${id} (${updated.provinceName})`,
      targetResource: "TrainingProposal",
      targetId: id,
    });

    return NextResponse.json({ success: true, message: "Cập nhật thành công", data: updated });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi cập nhật đề xuất." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const access = await authorizeAdmin(req, "proposals", "DELETE");
  if (!access.ok) return access.response;

  try {
    const session = access.session;
    if (
      session.role !== "TECHNICAL_ADMIN" &&
      session.role !== "SCHOOL_VIEWER" &&
      session.role !== "SYSTEM_ADMIN"
    ) {
      return NextResponse.json({ success: false, error: "Không có quyền xóa đề xuất." }, { status: 403 });
    }

    const { id } = await params;
    await TrainingProposalService.deleteProposal(id);

    await logActionFromRequest(req, {
      action: "PROPOSAL_DELETE",
      module: "TRAINING_PROPOSAL",
      description: `Xóa Bản Đề xuất Đào tạo ID: ${id}`,
      targetResource: "TrainingProposal",
      targetId: id,
    });

    return NextResponse.json({ success: true, message: "Xóa đề xuất thành công" });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi xóa đề xuất." },
      { status: 400 }
    );
  }
}
