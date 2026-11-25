import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { DuplicateDetectionService } from "@/services/duplicate-detection.service";
import type { SchoolDuplicateCase } from "@/lib/duplicate-review-contract";
import { Campaign } from "@/models/Campaign";

const trainingFormats = (formats: string[] | undefined) => [...(formats ?? [])].sort().join(",");

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "duplicateOverview");
  if (!access.ok) return access.response;

  try {
    const groups = (await DuplicateDetectionService.getDuplicateGroups()).filter(group => group.count >= 2);
    const ids = [...new Set(groups.map(group => group.campaignId))];
    const campaigns = await Campaign.find({ _id: { $in: ids } }).select("code").lean();
    const codes = new Map(campaigns.map(campaign => [String(campaign._id), campaign.code]));
    const data: SchoolDuplicateCase[] = groups.map(group => ({
      id: group.duplicateGroupId,
      campaign: codes.get(group.campaignId) ?? "Đợt khảo sát",
      provinceName: group.provinceName,
      communeName: group.communeName,
      agencyName: group.agencyName,
      positionTitle: group.positionTitle,
      responses: group.responses.map((response, index) => ({
        id: response._id,
        status: response.reviewStatus,
        reviewed: Boolean(response.reviewedAt),
        revision: response.reviewRevision ?? 0,
        history: response.reviewHistory ?? [],
        sameFormatsAsFirst: index === 0 ? null : trainingFormats(response.part4?.preferredFormats) === trainingFormats(group.responses[0].part4?.preferredFormats),
      })),
    }));
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được hồ sơ thẩm tra." }, { status: 503 });
  }
}
