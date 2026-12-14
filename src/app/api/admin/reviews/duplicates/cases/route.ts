import { NextRequest, NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin-access";
import { DuplicateDetectionService } from "@/services/duplicate-detection.service";
import type { SchoolDuplicateCase } from "@/lib/duplicate-review-contract";
import { Campaign } from "@/models/Campaign";

const trainingFormats = (formats: string[] | undefined) => [...(formats ?? [])].sort().join(",");

const EXP_LABELS: Record<string, string> = {
  LT_1: "Dưới 1 năm",
  "1_TO_3": "Từ 1 đến 3 năm",
  GT_3: "Trên 3 năm",
};

function formatTimeGap(baseDate: Date | string, currentDate: Date | string, index: number): string {
  const d = new Date(currentDate);
  const dateStr = d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  if (index === 0) return `Phiếu gốc nộp trước (${dateStr})`;
  const diffSec = Math.max(0, Math.round((d.getTime() - new Date(baseDate).getTime()) / 1000));
  if (diffSec < 60) return `Nộp sau phiếu #1 đúng ${diffSec} giây — Dấu hiệu bấm gửi đúp`;
  if (diffSec < 3600) return `Nộp sau phiếu #1 khoảng ${Math.round(diffSec / 60)} phút (${dateStr})`;
  if (diffSec < 86400) return `Nộp sau phiếu #1 khoảng ${Math.round(diffSec / 3600)} giờ (${dateStr})`;
  const days = Math.round((diffSec / 86400) * 10) / 10;
  return `Nộp sau phiếu #1 khoảng ${days.toLocaleString("vi-VN")} ngày (${dateStr})`;
}

function comparePart3(firstPart3: any[] | undefined, curPart3: any[] | undefined, isOutOfScope: boolean, index: number): string {
  if (isOutOfScope) return "Kết thúc sớm ở Phần II (ngoài phạm vi nghiệp vụ)";
  const cur = curPart3 ?? [];
  if (index === 0) return `Đánh giá ${cur.length} nhóm việc (dùng làm mốc đối chiếu)`;
  const base = firstPart3 ?? [];
  const baseMap = new Map(base.map((item) => [item.workgroupId, JSON.stringify(item)]));
  const total = Math.max(base.length, cur.length);
  if (total === 0) return "Không có dữ liệu Phần III";
  let sameCount = 0;
  for (const item of cur) {
    if (baseMap.get(item.workgroupId) === JSON.stringify(item)) sameCount += 1;
  }
  if (sameCount === total && base.length === cur.length) {
    return `Trùng khớp 100% (${total}/${total} nhóm việc, điểm tự chấm & chuyên đề)`;
  }
  const diffCount = total - sameCount;
  return `Khác biệt ${diffCount}/${total} nhóm việc về mức tự đánh giá / chuyên đề chọn học`;
}

export async function GET(request: NextRequest) {
  const access = await authorizeAdmin(request, "duplicateOverview");
  if (!access.ok) return access.response;

  try {
    const groups = (await DuplicateDetectionService.getDuplicateGroups()).filter(group => group.count >= 2);
    const ids = [...new Set(groups.map(group => group.campaignId))];
    const campaigns = await Campaign.find({ _id: { $in: ids } }).select("code").lean();
    const codes = new Map(campaigns.map(campaign => [String(campaign._id), campaign.code]));

    const data: SchoolDuplicateCase[] = groups.map(group => {
      const first = group.responses[0];
      return {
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
          sameFormatsAsFirst:
            index === 0
              ? null
              : trainingFormats(response.part4?.preferredFormats) ===
                trainingFormats(first.part4?.preferredFormats),
          timeGapLabel: formatTimeGap(first.submittedAt, response.submittedAt, index),
          experienceLabel: EXP_LABELS[response.part1?.experienceYears] || "Chưa rõ",
          part3ComparisonLabel: comparePart3(first.part3, response.part3, response.isOutOfScope, index),
        })),
      };
    });
    return NextResponse.json({ success: true, data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Chưa tải được hồ sơ thẩm tra." }, { status: 503 });
  }
}
