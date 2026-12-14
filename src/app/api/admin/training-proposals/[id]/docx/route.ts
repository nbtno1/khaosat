import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { TrainingProposalService } from "@/services/training-proposal.service";
import { logActionFromRequest } from "@/lib/audit-logger";
import { isPublishedProposal } from "@/lib/published-proposal";
import { proposalIdSchema } from "@/lib/validations/training-proposal.schema";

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
    if (!proposal) {
      return NextResponse.json({ success: false, error: "Không tìm thấy văn bản đề xuất." }, { status: 404 });
    }

    const publicPlan = access.session.role === "LOCAL_COORDINATOR";
    const approved = isPublishedProposal(proposal);
    if (publicPlan && (!approved || !access.session.assignedProvinceCodes.includes(proposal.provinceCode))) {
      return NextResponse.json({ success: false, error: "Không tìm thấy văn bản đề xuất." }, { status: 404 });
    }

    const buffer = TrainingProposalService.generateDocxBuffer(proposal, publicPlan, !approved);
    const safeCode = String(proposal.provinceCode || "ToanQuoc").replace(/[^a-zA-Z0-9_-]/g, "");
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const filename = `${approved ? "" : "DuThao_"}CongVan_DeXuatDaoTao_Tinh_${safeCode}_${dateStr}.docx`;

    await logActionFromRequest(req, {
      action: "EXPORT_PROPOSAL_DOCX",
      module: "TRAINING_PROPOSAL",
      description: `Xuất file Word (.docx) Công văn Đề xuất Đào tạo địa bàn ${proposal.provinceName}`,
      targetResource: "TrainingProposal",
      targetId: id,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Không thể xuất file Word." },
      { status: 500 }
    );
  }
}
