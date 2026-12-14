import { eligibleProposalCount, formatProposalCount } from "@/lib/proposal-evidence";
import type { ProposalWrite } from "@/lib/validations/training-proposal.schema";

export function ProposalBasis({ currentProposal }: { currentProposal: Pick<ProposalWrite, "item2_dataBasis" | "campaignCode" | "provinceName"> }) {
  const basis = currentProposal?.item2_dataBasis;
  const validCount = formatProposalCount(basis?.validCount);
  const outOfScopeCount = formatProposalCount(basis?.outOfScopeCount);
  const eligibleCount = formatProposalCount(eligibleProposalCount(basis?.validCount, basis?.outOfScopeCount));
  const totalCommunes = formatProposalCount(basis?.totalCommunes);
  const totalRespondents = formatProposalCount(basis?.totalRespondents);
  return <>
    {basis?.capturedAt && <p className="text-sm text-slate-600">
      Căn cứ đợt {currentProposal.campaignCode} · {new Date(basis.capturedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
    </p>}
    <p className="indent-7">
      Căn cứ kết quả khảo sát nhu cầu đào tạo, bồi dưỡng năng lực đối với cán bộ, công chức cấp xã tại{" "}
      <strong>{currentProposal.provinceName}</strong> (tổng cộng{" "}
      <strong>{totalRespondents}</strong> lượt tham gia từ{" "}
      <strong>{totalCommunes}</strong> xã, phường; trong đó{" "}
      <strong>{validCount}</strong> phiếu hợp lệ,{" "}
      <strong>{eligibleCount}</strong> phiếu đủ điều kiện phân tích sâu B2–B6 và{" "}
      <strong>{outOfScopeCount}</strong> phiếu ngoài phạm vi tài chính/tài sản công),
      Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán trân trọng đề xuất nội dung chương trình bồi dưỡng như sau:
    </p>
  </>;
}
