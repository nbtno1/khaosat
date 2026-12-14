import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { TrainingProposalService } from "@/services/training-proposal.service";
import { logActionFromRequest } from "@/lib/audit-logger";
import { isPublishedProposal, publishProposal } from "@/lib/published-proposal";
import { proposalProvinceSchema, proposalWriteSchema } from "@/lib/validations/training-proposal.schema";

export async function GET(req: NextRequest) {
  const access = await authorizeAdmin(req, "proposals", "GET");
  if (!access.ok) return access.response;

  try {
    const session = access.session;
    const { searchParams } = new URL(req.url);
    const requestedProvince = searchParams.get("provinceCode") || undefined;
    if (requestedProvince && !proposalProvinceSchema.safeParse(requestedProvince).success) {
      return NextResponse.json({ success: false, error: "Mã địa bàn không hợp lệ." }, { status: 400 });
    }

    if (session.role === "LOCAL_COORDINATOR") {
      const assigned = (session.assignedProvinceCodes || []).filter(Boolean);
      if (assigned.length === 0) {
        return NextResponse.json({ success: true, data: [] });
      }
      const allowedCodes =
        requestedProvince && requestedProvince !== "ALL"
          ? assigned.filter((code) => code === requestedProvince)
          : assigned;
      if (allowedCodes.length === 0) {
        return NextResponse.json(
          { success: false, error: "Địa bàn yêu cầu nằm ngoài phạm vi được cấp." },
          { status: 403 }
        );
      }
      const proposals = await TrainingProposalService.getProposals({
        provinceCodes: allowedCodes,
        published: true,
      });
      return NextResponse.json({ success: true, data: proposals.filter(isPublishedProposal).map(publishProposal) }, { headers: { "Cache-Control": "no-store" } });
    }

    const status = searchParams.get("status") || undefined;
    const proposals = await TrainingProposalService.getProposals({
      provinceCode: requestedProvince,
      status,
    });

    return NextResponse.json({
      success: true,
      data: proposals,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi nạp danh sách đề xuất đào tạo." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const access = await authorizeAdmin(req, "proposals", "POST");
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
      return NextResponse.json(
        { success: false, error: "Bạn không có quyền lập hoặc lưu đề xuất đào tạo." },
        { status: 403 }
      );
    }

    const parsed = proposalWriteSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ success: false, error: "Dữ liệu đề xuất không hợp lệ.", issues: parsed.error.issues }, { status: 400 });
    const created = await TrainingProposalService.createProposal({
      ...parsed.data,
      status: "DRAFT",
      item12_approval: { createdByName: session.fullName || session.username, createdByTitle: session.organization },
    });

    await logActionFromRequest(req, {
      action: "PROPOSAL_CREATE",
      module: "TRAINING_PROPOSAL",
      description: `Lưu Đề xuất Đào tạo cho địa bàn: ${created.provinceName}`,
      targetResource: "TrainingProposal",
      targetId: created._id.toString(),
      details: {
        provinceCode: created.provinceCode,
        title: created.title,
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Lưu bản đề xuất đào tạo thành công",
        data: created,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Lỗi khi lưu đề xuất đào tạo." },
      { status: 400 }
    );
  }
}
