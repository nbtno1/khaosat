import { z } from "zod";
import { authorizeAdmin } from "@/lib/admin-access";
import { NextRequest, NextResponse } from "next/server";
import { Campaign } from "@/models/Campaign";
import { Province } from "@/models/Province";
import { proposalProvinceSchema } from "@/lib/validations/training-proposal.schema";
import { TrainingProposalService } from "@/services/training-proposal.service";

const input = z.object({ provinceCode: proposalProvinceSchema.default("ALL"), campaignCode: z.string().trim().min(1).max(100).optional() });

export async function POST(req: NextRequest) {
  const access = await authorizeAdmin(req, "proposals", "POST");
  if (!access.ok) return access.response;
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ success: false, error: "Địa bàn hoặc đợt khảo sát không hợp lệ." }, { status: 400 });

  try {
    const session = access.session;
    const { provinceCode, campaignCode } = parsed.data;
    const protectedView = session.role !== "TECHNICAL_ADMIN";
    const [campaign, province] = await Promise.all([
      Campaign.findOne({
        ...(campaignCode && { code: campaignCode }),
        ...(protectedView && { status: { $in: ["OPEN", "CLOSED"] } }),
      }).sort({ startDate: -1, _id: -1 }).lean(),
      provinceCode === "ALL" ? null : Province.findOne({ provinceCode, isActive: true }).lean(),
    ]);
    if (!campaign || (provinceCode !== "ALL" && !province)) {
      return NextResponse.json({ success: false, error: "Địa bàn hoặc đợt khảo sát hiện chưa khả dụng." }, { status: 404 });
    }
    const draft = await TrainingProposalService.generateDraftFromAnalytics({
      provinceCode,
      provinceName: province?.fullName ?? "Toàn hệ thống",
      createdByName: session.fullName || session.username,
      campaignCode: campaign.code,
      filter: { campaignId: String(campaign._id), schemaVersion: campaign.schemaVersion },
      protectEvidence: protectedView,
    });
    return NextResponse.json({ success: true, data: draft }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tổng hợp được dữ liệu cho đề xuất." }, { status: 503 });
  }
}
