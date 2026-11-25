import { REVIEW_STATUS_LABELS, type ReviewHistoryEntry } from "@/lib/duplicate-review-contract";

export function ReviewDecisionHistory({ entries, reviewed }: { entries: ReviewHistoryEntry[]; reviewed: boolean }) {
  if (!entries.length) return reviewed ? <p className="text-sm text-slate-600">Đã chốt theo quy trình trước đây.</p> : null;
  return <details className="rounded-lg border border-slate-200 bg-slate-50 p-3">
    <summary className="cursor-pointer font-semibold text-[#12457a]">Lịch sử quyết định ({entries.length})</summary>
    <ol className="mt-2 divide-y divide-slate-200">
      {entries.map((entry, index) => <li key={entry.at + index} className="space-y-1 py-2">
        <p className="font-medium">{entry.actorRole === "SCHOOL_VIEWER" ? "Trường" : "Cục CNTT"} · {REVIEW_STATUS_LABELS[entry.decision]}</p>
        <p className="text-sm text-slate-600">{new Date(entry.at).toLocaleString("vi-VN")} · Trước đó: {REVIEW_STATUS_LABELS[entry.previousStatus]}</p>
        <p className="break-words text-slate-700">{entry.reason}</p>
      </li>)}
    </ol>
  </details>;
}
