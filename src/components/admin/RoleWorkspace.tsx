"use client";

import { useEffect, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";

export function useReadOnlyData<T>(url: string) {
  const [resultData, setResultData] = useState<{ url: string; value: T } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw Error(typeof result.error === "string" ? result.error : "Không tải được dữ liệu.");
        }
        if (!controller.signal.aborted) setResultData({ url, value: result.data });
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Không kết nối được máy chủ.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [url, revision]);

  const data = resultData?.url === url ? resultData.value : null;
  return { data, error, loading, reload: () => setRevision(count => count + 1) };
}

export const inputClass = "min-h-11 min-w-0 rounded-[10px] border border-slate-300 bg-white px-3 text-base text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#12457a]";

export function WorkspaceHeading({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-[24px] sm:text-[28px] leading-tight font-bold tracking-tight text-[#0e1c2e]">{title}</h1>
      {description && <p className="mt-1 text-[15px] sm:text-base leading-relaxed text-slate-600">{description}</p>}
    </div>
    {actions}
  </header>;
}

export function RefreshButton({ refresh, loading, label = "Làm mới số liệu" }: { refresh: () => void; loading: boolean; label?: string }) {
  return <button type="button" aria-label={label} title={label} onClick={refresh} disabled={loading}
    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[10px] border border-slate-300 bg-white text-[#12457a] hover:bg-slate-50 disabled:opacity-60">
    <RefreshCw className={loading ? "h-5 w-5 motion-safe:animate-spin" : "h-5 w-5"} aria-hidden="true" />
  </button>;
}

export function ReportStatus({ loading, error, refresh }: { loading: boolean; error: string; refresh: () => void }) {
  if (error) return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
    {error} <button type="button" className="ml-2 underline font-semibold" onClick={refresh}>Thử lại</button>
  </div>;
  if (loading) return <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-slate-600">Đang tải dữ liệu…</p>;
  return null;
}

const metricTone = {
  blue: "border-blue-200 bg-[#f0f7ff] text-[#12457a]",
  amber: "border-amber-200 bg-[#fff8ea] text-amber-900",
  teal: "border-teal-300 bg-[#e6f7f1] text-teal-950 ring-1 ring-teal-300/30",
  slate: "border-slate-200 bg-slate-50 text-slate-800",
};

export function MetricCards({ items }: { items: Array<{ label: string; value: string; tone?: keyof typeof metricTone }> }) {
  return <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {items.map((item, index) => <div key={item.label}
      className={"rounded-[14px] px-3.5 py-3.5 sm:px-5 sm:py-4 " + (item.tone
        ? "border " + metricTone[item.tone]
        : "civic-kpi border-t-[3px]")}
      style={item.tone ? undefined : { borderTopColor: ["#12457a", "#157347", "#a14a07", "#3e566f"][index % 4] }}>
      <dt className="text-[14px] sm:text-base font-semibold leading-snug text-slate-600">{item.label}</dt>
      <dd className={/^[\d.,]+%?$/.test(item.value)
        ? "mt-1 text-3xl sm:text-[36px] font-bold tabular-nums leading-tight " + (item.tone ? "" : "text-[#0e1c2e]")
        : "mt-1 text-base font-semibold text-amber-900"}>{item.value}</dd>
    </div>)}
  </dl>;
}
