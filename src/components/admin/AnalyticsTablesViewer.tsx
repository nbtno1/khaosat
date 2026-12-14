"use client";

import { useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CircleHelp, Download, MapPin, ShieldCheck } from "lucide-react";
import type { AnalyticsCampaign, SafeAnalyticsReport } from "@/lib/report-types";
import { useAdminSession } from "./AdminSession";
import { AnalyticsReportPanel, reportTabs } from "./ReadOnlyReports";
import { inputClass, RefreshButton, ReportStatus, useReadOnlyData } from "./RoleWorkspace";
import { AnalyticsNumberHelp } from "./AnalyticsNumberHelp";
import { ReportArchiveControls } from "./ReportArchiveControls";

export function AnalyticsTablesViewer() {
  const help = useRef<HTMLDialogElement>(null);
  const exportsMenu = useRef<HTMLDetailsElement>(null);
  const [download, setDownload] = useState<"idle" | "busy" | "done" | "failed">("idle");
  async function downloadExcel(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if (download === "busy") return;
    if (exportsMenu.current) exportsMenu.current.open = false;
    setDownload("busy");
    try {
      const response = await fetch(event.currentTarget.href, { cache: "no-store" });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("spreadsheetml")) throw Error("Excel");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = response.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "Bao_cao.xlsx";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setDownload("done");
    } catch { setDownload("failed"); }
  }
  const [filtersOpen, setFiltersOpen] = useState(false);
  const user = useAdminSession();
  const params = useSearchParams();
  const pathname = usePathname();
  const technical = user.role === "TECHNICAL_ADMIN";
  const local = user.role === "LOCAL_COORDINATOR";
  const protectedView = !technical || params.get("visibility") === "protected";
  const { data: provinces } = useReadOnlyData<Array<{ code: string; name: string }>>("/api/admin/catalog");
  const { data: campaigns, error: campaignError, loading: campaignsLoading, reload: reloadCampaigns } =
    useReadOnlyData<AnalyticsCampaign[]>("/api/admin/analytics/campaigns");
  const province = params.get("provinceCode") ?? (local ? user.assignedProvinceCodes[0] ?? "" : "");
  const campaignId = params.get("campaignId") ?? campaigns?.[0]?.id ?? "";
  const campaign = campaigns?.find(option => option.id === campaignId);
  const tab = reportTabs.find(item => item.id === params.get("table"))?.id ?? "b1";
  const scopeQuery = new URLSearchParams();
  if (province) scopeQuery.set("provinceCode", province);
  if (campaignId) scopeQuery.set("campaignId", campaignId);
  const reportQuery = new URLSearchParams({ view: "workspace", ...Object.fromEntries(scopeQuery) });
  if (protectedView) reportQuery.set("visibility", "protected");

  const { data, loading, error, reload } = useReadOnlyData<SafeAnalyticsReport>("/api/admin/analytics/tables?" + reportQuery);
  const pending = loading || (campaignsLoading && !campaignId);
  const report = !pending && !campaignError && !error ? data : null;
  const protectedOutput = protectedView;
  const excelQuery = new URLSearchParams(scopeQuery);
  excelQuery.set("mode", protectedOutput ? "LOCAL_CONFIDENTIAL" : "INTERNAL");
  const scopeName = data?.scope ?? provinces?.find(item => item.code === province)?.name ??
    (local ? user.organization : "Toàn hệ thống");

  function update(key: string, value: string) {
    if (exportsMenu.current) exportsMenu.current.open = false;
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(null, "", pathname + (next.size ? "?" + next : ""));
  }

  function refresh() {
    reloadCampaigns();
    reload();
  }

  return <div data-workspace="analytics" className="flex h-full min-h-0 min-w-0 flex-col gap-2">
    {download !== "idle" && <div role="status" className="flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-950">
      {download === "busy" ? "Đang tạo Excel… Vui lòng giữ trang này mở." : download === "done" ? "Đã chuyển tệp Excel tới trình duyệt." : "Chưa tạo được Excel. Vui lòng thử lại."}
      {download !== "busy" && <button type="button" className="p-1 font-bold" onClick={() => setDownload("idle")}>Đóng</button>}
    </div>}
    <div className="shrink-0 space-y-2">
      <header className="flex items-start justify-between gap-2 rounded-2xl border border-[#d5e5f5] bg-[#edf5fc] px-3 py-2 sm:items-center sm:px-5">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight tracking-tight text-[#102d49] sm:text-[26px]">Phân tích kết quả khảo sát</h1>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" aria-label="Cách đọc số liệu" title="Cách đọc số liệu" aria-haspopup="dialog"
            onClick={() => help.current?.showModal()}
            className="inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-[10px] border border-[#b7cde2] bg-white px-2 text-[15px] font-semibold text-[#12457a] hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-[#12457a] sm:px-3">
            <CircleHelp className="size-5 shrink-0" aria-hidden="true" /><span className="hidden sm:inline">Cách đọc số liệu</span>
          </button>
          <RefreshButton refresh={refresh} loading={pending} />
        </div>
      </header>
      <button type="button" className="civic-panel flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3 text-left text-sm font-semibold sm:hidden"
        aria-expanded={filtersOpen} aria-controls="analytics-filters" onClick={() => setFiltersOpen(open => !open)}>
        <span className="min-w-0 truncate">{scopeName}{campaign ? " · " + campaign.code : ""}</span>
        <span className="shrink-0 text-[#12457a]">{filtersOpen ? "Thu gọn" : "Bộ lọc và xuất"}</span>
      </button>
      <div id="analytics-filters" className={`civic-panel ${filtersOpen ? "flex" : "hidden"} flex-wrap items-end justify-between gap-x-4 gap-y-2 rounded-xl px-3 py-2 sm:flex`}>
        <div className="flex min-w-0 flex-wrap items-end gap-2.5">
          {(!local || user.assignedProvinceCodes.length > 1) ? (
            <label className="grid gap-1 text-sm font-semibold text-slate-600">
              Địa bàn
              <select aria-label="Địa bàn" className={inputClass + " max-w-[min(70vw,245px)]"} value={province}
                onChange={event => update("provinceCode", event.target.value)}>
                {!local && <option value="">Toàn hệ thống</option>}
                {(provinces ?? []).map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
              </select>
            </label>
          ) : <span className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 font-semibold text-[#12457a]">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />{scopeName}
          </span>}

          {(campaigns?.length ?? 0) > 1 ? <label className="grid gap-1 text-sm font-semibold text-slate-600">
            Đợt khảo sát
            <select aria-label="Đợt khảo sát" className={inputClass + " max-w-[min(70vw,225px)]"} value={campaignId}
              onChange={event => update("campaignId", event.target.value)}>
              {campaigns?.map(item => <option key={item.id} value={item.id}>{item.code}</option>)}
            </select>
          </label> : campaign && <span className="inline-flex min-h-8 items-center rounded-lg px-2 text-sm font-semibold text-slate-600 lg:min-h-11" title={campaign.title}>Đợt {campaign.code}</span>}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {technical ? <>
            {<label className="grid gap-1 text-sm font-semibold text-slate-600">
              Chế độ số liệu
              <select aria-label="Chế độ số liệu" className={inputClass + (protectedView ? " border-teal-200 bg-teal-50 text-teal-900" : " border-blue-200 bg-blue-50 text-[#12457a]")} value={protectedView ? "protected" : "internal"}
                onChange={event => update("visibility", event.target.value === "protected" ? "protected" : "")}>
                <option value="internal">Nội bộ</option>
                <option value="protected">Đã bảo vệ nhóm nhỏ</option>
              </select>
            </label>}
            {report && <details ref={exportsMenu} className="relative z-20 self-end" onKeyDown={event => {
              if (event.key === "Escape" && exportsMenu.current?.open) {
                exportsMenu.current.open = false;
                exportsMenu.current.querySelector("summary")?.focus();
              }
            }}>
              <summary className={inputClass + " flex cursor-pointer items-center gap-2 font-semibold text-[#12457a]"}>
                <Download className="size-4" aria-hidden="true" /> Xuất dữ liệu
              </summary>
              <div className="absolute left-0 z-20 mt-1 grid w-48 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg sm:left-auto sm:right-0">
                <a className="rounded-lg px-3 py-2 hover:bg-slate-100" aria-disabled={download === "busy"} onClick={downloadExcel} href={"/api/admin/export/excel?" + excelQuery}>{protectedOutput ? "Excel đã bảo vệ" : "Excel nội bộ"}</a>
                {!protectedOutput && <a className="rounded-lg px-3 py-2 hover:bg-slate-100" href={"/api/admin/export/raw-data?" + scopeQuery}>Dữ liệu gốc</a>}
              </div>
            </details>}
            <ReportArchiveControls query={scopeQuery.toString()} ready={Boolean(report && !protectedOutput)} />
          </> : <>
            {<button type="button" aria-haspopup="dialog" onClick={() => help.current?.showModal()}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-100">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" /> Đã bảo vệ nhóm nhỏ
              <CircleHelp className="size-3.5 shrink-0" aria-hidden="true" />
            </button>}
            {report && (
              <a
                aria-disabled={download === "busy"} onClick={downloadExcel} href={"/api/admin/export/excel?" + excelQuery}
                className={inputClass + " inline-flex items-center gap-2 font-semibold text-[#12457a] hover:bg-blue-50"}
              >
                <Download className="size-4 shrink-0" aria-hidden="true" />
                <span>Xuất Excel 6 bảng</span>
              </a>
            )}
          </>}
        </div>
      </div>

      <div role="tablist" aria-label="Bảng kết quả" className="grid grid-cols-6 gap-1 rounded-xl border border-slate-200 bg-[#f2f6fb] p-1">
        {reportTabs.map((item, index) => <button key={item.id} type="button" id={"tab-" + item.id} role="tab"
          aria-label={item.id.toUpperCase() + " · " + item.label} aria-controls="report-panel"
          aria-selected={tab === item.id} tabIndex={tab === item.id ? 0 : -1}
          onClick={() => update("table", item.id)}
          onKeyDown={event => {
            const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
            if (!direction) return;
            event.preventDefault();
            const next = reportTabs[(index + direction + reportTabs.length) % reportTabs.length].id;
            update("table", next);
            document.getElementById("tab-" + next)?.focus();
          }}
          className={"flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-sm font-bold transition-colors motion-reduce:transition-none " +
            (item.id === tab ? "bg-[#12457a] text-white shadow-sm" : "text-[#314e69] hover:bg-white")}>
          <span className={"rounded-md px-1.5 py-0.5 leading-none " + (item.id === tab ? "bg-white/15" : "bg-white text-[#12457a]")}>{item.id.toUpperCase()}</span>
          <span className="hidden leading-tight lg:block">{item.label}</span>
        </button>)}
      </div>
    </div>

    <div id="report-panel" role="tabpanel" aria-labelledby={"tab-" + tab} tabIndex={0}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5 pb-3 focus-visible:outline focus-visible:outline-[#12457a]">
      <ReportStatus loading={pending} error={campaignError || error} refresh={refresh} />
      {report && <AnalyticsReportPanel key={tab + "|" + scopeQuery} tab={tab} report={report} />}
    </div>
    <AnalyticsNumberHelp dialogRef={help} demo={false} />
  </div>;
}
