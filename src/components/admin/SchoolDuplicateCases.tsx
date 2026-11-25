"use client";

import { useEffect, useRef, useState } from "react";
import { FileSearch } from "lucide-react";
import { REVIEW_STATUS_LABELS, type DuplicateDecision, type SchoolDuplicateCase } from "@/lib/duplicate-review-contract";
import { ReviewDecisionHistory } from "./ReviewDecisionHistory";
import { inputClass, RefreshButton, ReportStatus, useReadOnlyData } from "./RoleWorkspace";

type Target = { id: string; revision: number; decision: DuplicateDecision; label: string };
const button = "min-h-11 rounded-lg border px-3 font-semibold text-[#12457a] disabled:opacity-50 hover:bg-slate-50";

export function SchoolDuplicateCases({ onDecision }: { onDecision: () => void }) {
  const { data, loading, error, reload } = useReadOnlyData<SchoolDuplicateCase[]>("/api/admin/reviews/duplicates/cases");
  const [filter, setFilter] = useState("OPEN");
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  const cases = (data ?? []).filter(group => {
    const completed = group.responses.every(response => response.reviewed);
    return filter === "ALL" || (filter === "DONE" ? completed : !completed);
  });

  useEffect(() => {
    if (target && !dialog.current?.open) dialog.current?.showModal();
    if (!target && dialog.current?.open) dialog.current.close();
  }, [target]);

  function pick(next: Target) {
    setProblem("");
    setReason("");
    setTarget(next);
  }

  async function save() {
    if (!target || !reason.trim()) return;
    setSaving(true);
    setProblem("");
    try {
      const response = await fetch("/api/admin/reviews/duplicates/" + target.id + "/decision", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: target.decision, reason, expectedRevision: target.revision }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        if (response.status === 409 || response.status === 403) reload();
        throw Error(result.error?.message || "Không lưu được quyết định.");
      }
      setNotice("Đã chốt " + target.label.toLowerCase() + ". Quyết định được lưu trong lịch sử.");
      setTarget(null);
      reload();
      onDecision();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Không lưu được quyết định.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="civic-panel rounded-[14px] overflow-hidden">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold"><FileSearch className="h-5 w-5 text-[#12457a]" aria-hidden="true" /> Hồ sơ cần thẩm tra</h2>
        <p className="mt-1 text-slate-600">Đối chiếu dấu hiệu và ghi căn cứ trước khi chốt từng phiếu.</p>
      </div>
      <div className="flex items-center gap-2">
        <select className={inputClass} aria-label="Lọc nhóm thẩm tra" value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="OPEN">Còn phiếu chưa chốt</option><option value="DONE">Đã chốt đủ</option><option value="ALL">Tất cả nhóm</option>
        </select>
        <RefreshButton refresh={reload} loading={loading} label="Tải lại hồ sơ" />
      </div>
    </header>
    {notice && <p role="status" className="mx-4 mt-4 rounded-lg bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    <ReportStatus loading={loading && !data} error={error} refresh={reload} />
    <div className="divide-y divide-slate-200">
      {cases.map(group => <details key={group.id} className="p-4">
        <summary className="cursor-pointer select-none font-semibold text-[#12457a]">
          {group.communeName} · {group.provinceName} · {group.responses.length} phiếu
        </summary>
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600">{group.campaign} · {group.agencyName} · {group.positionTitle}</p>
          <p className="rounded-lg border border-sky-100 bg-sky-50 p-3 text-slate-700">Cùng xã/phường, cơ quan, vị trí và cả 16 trạng thái ở Câu 6. Cần căn cứ xác minh để kết luận.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {group.responses.map((response,index) => {
              const label = "Phiếu " + (index + 1);
              return <article key={response.id} className="space-y-3 rounded-xl border border-slate-200 p-3.5">
                <div>
                  <h3 className="font-bold">{label} <span className="ml-1 text-sm font-normal text-slate-600">· {index === 0 ? "Nộp trước" : "Nộp sau"}</span></h3>
                  <p className="text-sm text-slate-600">{response.reviewed ? "Đã chốt" : "Chưa chốt"} · {REVIEW_STATUS_LABELS[response.status]}</p>
                </div>
                {response.sameFormatsAsFirst !== null && <p className="text-sm text-slate-600">
                  Hình thức học {response.sameFormatsAsFirst ? "giống" : "khác"} phiếu nộp trước. Đây là dấu hiệu tham khảo.
                </p>}
                <ReviewDecisionHistory entries={response.history} reviewed={response.reviewed} />
                {response.reviewed ? <p className="text-sm text-slate-600">Cục CNTT có quyền sửa quyết định.</p> : <div className="flex flex-wrap gap-2">
                  <button type="button" className={button} disabled={loading} onClick={() => pick({ id: response.id, revision: response.revision, decision: "VALID", label })}>Tính phiếu này</button>
                  <button type="button" className={button + " text-rose-800"} disabled={loading} onClick={() => pick({ id: response.id, revision: response.revision, decision: "EXCLUDED", label })}>Loại khỏi tổng hợp</button>
                </div>}
              </article>;
            })}
          </div>
        </div>
      </details>)}
    </div>
    {data && !cases.length && <p className="p-5 text-slate-600">Không có nhóm phù hợp với bộ lọc.</p>}
    <dialog ref={dialog} aria-labelledby="school-decision-title"
      onCancel={event => { event.preventDefault(); if (!saving) setTarget(null); }}
      className="m-auto w-[min(92vw,28rem)] max-h-[90dvh] overflow-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl backdrop:bg-slate-900/55">
      {target && <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(); }}>
        <h2 id="school-decision-title" className="text-lg font-bold">Chốt {target.label.toLowerCase()}</h2>
        <p>{REVIEW_STATUS_LABELS[target.decision]}. Sau khi lưu, Cục CNTT có quyền kiểm tra và sửa.</p>
        <label htmlFor="school-decision-reason" className="block font-semibold">Căn cứ thẩm tra</label>
        <textarea id="school-decision-reason" autoFocus required rows={3} maxLength={500} value={reason} onChange={event => setReason(event.target.value)}
          placeholder="Ghi căn cứ nghiệp vụ, tránh ghi thông tin cá nhân" className="w-full rounded-lg border border-slate-300 p-3 text-base" />
        {problem && <p role="alert" className="text-rose-800">{problem}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={button} disabled={saving} onClick={() => setTarget(null)}>Quay lại</button>
          <button type="submit" disabled={saving || !reason.trim()} className="civic-btn-primary min-h-11 rounded-lg px-4 font-semibold disabled:opacity-50">{saving ? "Đang lưu…" : "Chốt quyết định"}</button>
        </div>
      </form>}
    </dialog>
  </section>;
}
