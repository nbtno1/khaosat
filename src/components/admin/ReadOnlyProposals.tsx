
"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";
import type { ITrainingProposal } from "@/models/TrainingProposal";
import { inputClass, RefreshButton, ReportStatus, useReadOnlyData, WorkspaceHeading } from "./RoleWorkspace";

const formatDate = (date: string | Date | undefined) => date ? new Date(date).toLocaleDateString("vi-VN") : "—";
const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase();

function proposalSections(p: ITrainingProposal): Array<[string, string]> {
  const basis = p.item2_dataBasis;
  const approval = p.item12_approval;
  return [
    ["Thông tin bản đề xuất", [p.provinceName, p.campaignCode, "Bộ phiếu " + p.schemaVersion, formatDate(p.proposalDate)].join(" · ")],
    ["Cơ sở dữ liệu", ["Tiếp nhận " + basis.totalRespondents, "Hợp lệ " + basis.validCount, "Loại trừ " + basis.excludedCount,
      "Ngoài phạm vi " + basis.outOfScopeCount, "Xã có phiếu " + basis.totalCommunes].join(" · ")],
    ["Chuyên đề đề xuất", p.item3_proposedTopics.map(topic => [
      topic.workgroupTitle + " · " + topic.topicTitle,
      "Đối tượng " + topic.targetAudience, "Lý do " + topic.reason, "Khoảng thiếu hụt " + topic.gapSummary,
      "Thời lượng " + topic.suggestedDuration,
    ].join(" — ")).join("\n\n")],
    ["Lý do lựa chọn", p.item4_selectionReasons],
    ["Phân tích khoảng thiếu hụt", p.item5_capacityGapAnalysis],
    ["Hình thức tổ chức", p.item6_suggestedFormats.join(", ")],
    ["Thời điểm và thời lượng", p.item7_timingAndDuration],
    ["Người chưa có dịp thực hiện", p.item8_noChanceModule],
    ["Bảo vệ nhóm nhỏ", p.item9_smallGroupStrategy],
    ["Kiến nghị ngoài đào tạo", p.item10_institutionalRecommendations],
    ["Giới hạn sử dụng kết quả", p.item11_legalDisclaimer],
    ["Phê duyệt", [approval.createdByName, approval.createdByTitle, "Người duyệt " + (approval.approvedByName || "—"),
      approval.approvedByTitle, formatDate(approval.approvedAt)].filter(Boolean).join(" · ")],
  ];
}

export function ReadOnlyProposals() {
  const { data, loading, error, reload } = useReadOnlyData<ITrainingProposal[]>("/api/admin/training-proposals");
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const listSearch = useRef<HTMLInputElement>(null);
  const workspace = useRef<HTMLDivElement>(null);

  const active = data?.find(proposal => String(proposal._id) === selected);
  const proposals = (data ?? []).filter(proposal => fold([proposal.title, proposal.provinceName, proposal.campaignCode].join(" ")).includes(fold(search.trim())));
  const sections = active ? proposalSections(active) : [];

  useEffect(() => {
    if (!active) return;
    workspace.current?.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
  }, [active]);

  return <div ref={workspace} className="min-h-0 flex-1 overflow-y-auto">
    <div className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-8 sm:py-5">
      <WorkspaceHeading title="Đề xuất đào tạo" description={active ? "Tài liệu đã duyệt · Chỉ xem" : "Tra cứu đề xuất đã duyệt theo tên, địa bàn hoặc mã đợt."}
        actions={!active && <RefreshButton refresh={reload} loading={loading} label="Làm mới đề xuất" />} />
      <ReportStatus loading={loading && !data} error={error} refresh={reload} />
      {active ? <>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border bg-white px-3 font-semibold text-[#12457a]"
          onClick={() => { setSelected(""); requestAnimationFrame(() => listSearch.current?.focus()); }}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Về danh sách
        </button>
        <article className="civic-panel rounded-[14px] p-4 sm:p-6">
          <h2 ref={title} tabIndex={-1} className="text-xl sm:text-2xl font-bold">{active.title}</h2>
          <div className="mt-4 grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
            <details open className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <summary className="cursor-pointer font-bold">Mục lục 12 phần</summary>
              <ol className="mt-2 space-y-1">{sections.map(([label], index) => <li key={label}>
                <a href={"#de-xuat-" + (index + 1)} className="block py-1 text-[#12457a] hover:underline">{index + 1}. {label}</a>
              </li>)}</ol>
            </details>
            <div className="min-w-0 space-y-5">{sections.map(([label, content], index) => <section key={label} id={"de-xuat-" + (index + 1)} className="scroll-mt-4">
              <h3 className="text-lg font-semibold text-[#12457a]">{index + 1}. {label}</h3>
              <p className="mt-1.5 text-base leading-relaxed whitespace-pre-line text-slate-700">{content || "Chưa có nội dung."}</p>
            </section>)}</div>
          </div>
        </article>
      </> : <section className="civic-panel rounded-[14px] overflow-hidden">
        <div className="flex flex-wrap gap-3 items-center justify-between border-b border-slate-200 p-4">
          <h2 className="text-lg font-bold">Danh sách đã duyệt</h2>
          <label className="relative min-w-0">
            <Search className="absolute left-3 top-3 h-5 w-5 text-slate-500" aria-hidden="true" />
            <input ref={listSearch} aria-label="Tìm đề xuất" placeholder="Tìm đề xuất" value={search} onChange={event => setSearch(event.target.value)}
              className={inputClass + " w-full pl-10"} />
          </label>
        </div>
        <ul className="divide-y divide-slate-200">
          {proposals.map(proposal => <li key={String(proposal._id)}>
            <button type="button" onClick={() => setSelected(String(proposal._id))}
              className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left hover:bg-slate-50">
              <span><strong className="block leading-snug">{proposal.title}</strong>
                <span className="mt-1 block text-sm text-slate-600">{proposal.provinceName} · {proposal.campaignCode} · Duyệt {formatDate(proposal.item12_approval.approvedAt)}</span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-[#12457a]" aria-hidden="true" />
            </button>
          </li>)}
        </ul>
        {data && !proposals.length && <p className="p-5 text-slate-600">{search ? "Không có đề xuất phù hợp." : "Chưa có đề xuất đã duyệt."}</p>}
      </section>}
    </div>
  </div>;
}
