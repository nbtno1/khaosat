"use client";

import { Fragment, useMemo, useState } from "react";
import { ArrowDownUp, ChevronDown, ListFilter, Search, X } from "lucide-react";
import type { ReportRow, ReportSection, SafeAnalyticsReport } from "@/lib/report-types";
import { useProgressiveItems } from "@/hooks/useProgressiveItems";
import { inputClass, MetricCards } from "./RoleWorkspace";

export const reportTabs = [
  { id: "b1", label: "Người trả lời", hint: "Kiểm tra ai được tính vào kết quả khảo sát." },
  { id: "b2", label: "Nhóm công việc", hint: "Đối chiếu bốn trạng thái phân công của từng nhóm." },
  { id: "b3", label: "Khoảng thiếu hụt", hint: "Kết quả dựa trên mức tự đánh giá và mức yêu cầu theo từng vai trò." },
  { id: "b4", label: "Nội dung cần học", hint: "Xem chuyên đề cần học và mức độ cấp thiết để lập kế hoạch." },
  { id: "b5", label: "Khó khăn", hint: "Phân biệt nhu cầu đào tạo với vướng mắc về hướng dẫn, quy trình, nhân lực và công cụ." },
  { id: "b6", label: "Hình thức học", hint: "Mỗi người có thể chọn tối đa hai hình thức. Tổng tỷ lệ có thể vượt 100%." },
] as const;

type TabId = typeof reportTabs[number]["id"];
const hidden = (value: string) => value.startsWith("Ẩn");
const countIn = (value: string) => {
  const match = value.match(/^([0-9.]+)(?:\s·|$)/);
  return match ? Number(match[1].replaceAll(".", "")) : null;
};
const percentIn = (value: string) => {
  const match = value.match(/([0-9]+(?:[,.][0-9]+)?)%$/);
  return match ? Number(match[1].replace(",", ".")) : null;
};
const statusTone = ["bg-emerald-50/80 text-emerald-900", "bg-amber-50/80 text-amber-900", "bg-blue-50/80 text-blue-900", "bg-slate-100/80 text-slate-700"];
const statusBar = ["bg-emerald-600", "bg-amber-600", "bg-blue-600", "bg-slate-500"];
const headingTone: Record<TabId, string> = {
  b1: "border-blue-200 border-l-[#1764a3] bg-[#f0f7ff]",
  b2: "border-teal-200 border-l-teal-600 bg-[#effaf7]",
  b3: "border-rose-200 border-l-rose-600 bg-[#fff5f6]",
  b4: "border-amber-200 border-l-amber-600 bg-[#fff8e9]",
  b5: "border-violet-200 border-l-violet-600 bg-[#f8f5ff]",
  b6: "border-blue-200 border-l-[#1764a3] bg-[#f0f7ff]",
};
const b2Labels = ["Đang thực hiện", "Được giao, chưa có dịp", "Chỉ phối hợp", "Không được giao"];

function Metric({ value, emphasize = false, bar }: { value: string; emphasize?: boolean; bar?: string }) {
  if (hidden(value)) return <span className="font-medium text-amber-800" title={value} aria-label={value}>Ẩn</span>;
  const [count, ratio] = value.split(" · ");
  if (ratio && ratio !== "—") {
    const percent = percentIn(ratio);
    return <span className="inline-grid min-w-0 leading-tight">
      <strong className={"font-bold " + (emphasize ? "text-xl text-rose-800" : bar ? "text-[17px]" : "")}>{ratio}</strong>
      <span className="mt-1 text-[13px] font-medium text-slate-600">{count} người</span>
      {bar && percent !== null && percent > 0 && <span aria-hidden="true" className="mt-2 h-1 w-full min-w-8 overflow-hidden rounded-full bg-slate-300/50">
        <span className={"block h-full rounded-full " + bar} style={{ width: Math.min(percent, 100) + "%" }} />
      </span>}
    </span>;
  }
  return <span>{ratio === "—" ? "—" : count}</span>;
}

function DetailsMetrics({ section, row }: { section: ReportSection; row: ReportRow }) {
  return <div className="grid gap-4 sm:grid-cols-2">
    {[
      { title: "Phân bố mức tự đánh giá", indices: [3, 4, 5, 6] },
      { title: "Khoảng thiếu hụt", indices: [8, 9, 10] },
    ].map(group => <div key={group.title} className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="font-bold text-slate-800">{group.title}</div>
      <dl className="mt-2 grid grid-cols-2 gap-2">
        {group.indices.map(index => <div key={index}>
          <dt className="text-sm text-slate-600">{index >= 8 ? "Thiếu " + (index - 7) + " mức" : section.columns[index]}</dt>
          <dd className="font-semibold tabular-nums"><Metric value={row.cells[index]} /></dd>
        </div>)}
      </dl>
    </div>)}
    {row.note && <p className="text-sm text-slate-600 sm:col-span-2">{row.note}</p>}
  </div>;
}

function FormatBars({ section, report }: { section: ReportSection; report: SafeAnalyticsReport }) {
  const rows = [...section.rows].sort((a, b) => (countIn(b.cells[1]) ?? -1) - (countIn(a.cells[1]) ?? -1));
  const firstVisible = rows.find(row => percentIn(row.cells[2]) !== null);
  const maximum = firstVisible ? percentIn(firstVisible.cells[2]) : null;
  const suppressed = rows.reduce((total, row) => total + row.cells.filter(hidden).length, 0);
  return <>
    <section className="civic-panel rounded-xl border border-blue-100 p-3.5 sm:p-4">
      <p className="mb-2.5 text-sm font-semibold text-slate-700">Số người trong mẫu <span className="ml-1 text-[#12457a]"><Metric value={report.sample.eligible} /></span></p>
      {rows.length === 0 && <p className="text-slate-600">Chưa có hình thức học để hiển thị.</p>}
      <ol className="space-y-2">
        {rows.map(row => {
          const pct = percentIn(row.cells[2]);
          const lead = pct !== null && pct > 0 && pct === maximum;
          return <li key={row.id} className={"space-y-1.5 rounded-xl border px-3 py-2 " + (lead ? "border-blue-200 bg-[#edf5fd]" : "border-slate-100 bg-white")}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-semibold text-slate-900">{row.label}</span>
              <span className="tabular-nums text-sm text-slate-600">{hidden(row.cells[1]) ? <Metric value={row.cells[1]} /> :
                <>{row.cells[1]} người <span aria-hidden="true">·</span> <strong className={"font-bold " + (lead ? "text-lg text-[#12457a]" : "text-[#12457a]")}><Metric value={row.cells[2]} /></strong></>}</span>
            </div>
            {pct !== null && <div className="h-2.5 rounded-full bg-blue-50" aria-hidden="true">
              <div className={"h-full rounded-full " + (lead ? "bg-[#155f9d]" : "bg-[#66a5d6]")} style={{ width: Math.min(pct, 100) + "%" }} />
            </div>}
          </li>;
        })}
      </ol>
    </section>
    {(report.limitations.length > 0 || suppressed > 0) && <details className="civic-panel rounded-lg px-4 py-2">
      <summary className="cursor-pointer font-semibold text-[#12457a]">Giới hạn dữ liệu</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
        {report.limitations.map(item => <li key={item}>{item}</li>)}
        {!!suppressed && <li>{suppressed} ô được bảo vệ trong bảng B6.</li>}
      </ul>
    </details>}
  </>;
}

function GroupLabel({ row, tab, compact = false }: { row: ReportRow; tab: TabId; compact?: boolean }) {
  return <div className="min-w-0 space-y-1">
    {!compact && row.group?.code && <span className="mr-2 inline-block rounded bg-[#eaf2fa] px-1.5 py-0.5 text-[13px] font-bold text-[#12457a]">{row.group.code}</span>}
    <span className="font-semibold leading-snug text-[#0e1c2e]">{compact && tab === "b3" ? row.cells[0] : row.label}</span>
    {!compact && (tab === "b4" || tab === "b5") && row.group?.name && <p className="text-sm font-normal text-slate-600">{row.group.name}</p>}
    {row.category && <p><span className={"inline-block rounded-full px-2 py-0.5 text-xs font-semibold " +
      (row.category === "Ngoài đào tạo" ? "border border-amber-200 bg-amber-50 text-amber-900" :
        row.category === "Đào tạo" ? "border border-teal-200 bg-teal-50 text-teal-900" : "border border-slate-200 bg-slate-50 text-slate-700")}>{row.category}</span></p>}
  </div>;
}

function groupSummaryChips(tab: TabId, groupRows: ReportRow[]) {
  if (tab === "b3") {
    const activeRoles = groupRows.filter(r => (countIn(r.cells[2]) ?? 0) > 0).length;
    const pcts = groupRows.map(r => percentIn(r.cells[7])).filter((v): v is number => v !== null);
    const maxPct = pcts.length ? Math.max(...pcts) : null;
    return <>
      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">
        {activeRoles}/{groupRows.length} vai trò có dữ liệu
      </span>
      {maxPct !== null && <span className={"rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums " +
        (maxPct > 0 ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-800")}>
        Dưới chuẩn cao nhất: {maxPct.toLocaleString("vi-VN")}%
      </span>}
    </>;
  }
  if (tab === "b4") {
    const counts6m = groupRows.map(r => countIn(r.cells[3])).filter((v): v is number => v !== null);
    const max6m = counts6m.length ? Math.max(...counts6m) : null;
    return <>
      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">
        {groupRows.length} chuyên đề
      </span>
      {max6m !== null && max6m > 0 && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-amber-900">
        6 tháng cao nhất: {max6m.toLocaleString("vi-VN")}
      </span>}
    </>;
  }
  const rates = groupRows.map(r => percentIn(r.cells[2])).filter((v): v is number => v !== null);
  const maxRate = rates.length ? Math.max(...rates) : null;
  return <>
    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600">
      {groupRows.length} khó khăn
    </span>
    {maxRate !== null && maxRate > 0 && <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-violet-900">
      Cao nhất: {maxRate.toLocaleString("vi-VN")}%
    </span>}
  </>;
}

export function AnalyticsReportPanel({ tab, report }: { tab: TabId; report: SafeAnalyticsReport }) {
  const meta = reportTabs.find(item => item.id === tab)!;
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [distribution, setDistribution] = useState("b1");
  const [group, setGroup] = useState("");
  const [role, setRole] = useState("");
  const [category, setCategory] = useState("");
  const [onlyWithData, setOnlyWithData] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<number | null>(tab === "b4" ? 3 : null);
  const [viewMode, setViewMode] = useState<"grouped" | "flat">(tab === "b3" || tab === "b4" || tab === "b5" ? "grouped" : "flat");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const section = report.sections.find(item => item.id === (tab === "b1" ? distribution : tab));
  const source = section?.rows;
  const groupOptions = useMemo(() => [...new Map((source ?? []).flatMap(row =>
    row.group?.code ? [[row.group.code, row.group.name] as const] : [])).entries()], [source]);
  const roles = useMemo(() => tab === "b3" ? [...new Set((source ?? []).map(row => row.cells[0]))] : [], [source, tab]);
  const categories = useMemo(() => tab === "b5" ? [...new Set((source ?? []).map(row => row.category).filter((c): c is string => Boolean(c)))] : [], [source, tab]);
  const normalizedQuery = query.trim().toLocaleLowerCase("vi-VN");
  const rows = useMemo(() => {
    const filtered = (source ?? []).filter(item => {
      if (group && item.group?.code !== group) return false;
      if (role && item.cells[0] !== role) return false;
      if (tab === "b3" && onlyWithData && countIn(item.cells[2]) === 0) return false;
      if (tab === "b5" && category && item.category !== category) return false;
      if (tab === "b4" && normalizedQuery) {
        const hay = [item.label, item.group?.code, item.group?.name].filter(Boolean).join(" ").toLocaleLowerCase("vi-VN");
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });
    if (sort === null) return filtered;
    const score = (row: ReportRow) => {
      if (tab === "b3" && sort === 7) return percentIn(row.cells[7]) ?? -1;
      if (tab === "b5" && sort === 2) return percentIn(row.cells[2]) ?? -1;
      return countIn(row.cells[sort]) ?? -1;
    };
    return [...filtered].sort((a, b) => score(b) - score(a));
  }, [category, group, normalizedQuery, onlyWithData, role, sort, source, tab]);
  const canGroup = (tab === "b3" || tab === "b4" || tab === "b5") && groupOptions.length > 0;
  const isGrouped = canGroup && viewMode === "grouped";
  const groupedBuckets = useMemo(() => {
    if (!isGrouped) return [];
    const byCode = new Map<string, ReportRow[]>();
    for (const row of rows) {
      const code = row.group?.code ?? "OTHER";
      const list = byCode.get(code);
      if (list) list.push(row);
      else byCode.set(code, [row]);
    }
    return groupOptions
      .filter(([code]) => byCode.has(code))
      .map(([code, name]) => ({ code, name, items: byCode.get(code)! }));
  }, [groupOptions, isGrouped, rows]);
  const isGroupOpen = (code: string) => Boolean(group) || Boolean(openGroups[code]);
  const allGroupsOpen = groupedBuckets.length > 0 && groupedBuckets.every(b => isGroupOpen(b.code));
  const toggleAllGroups = () => {
    const next = !allGroupsOpen;
    const map: Record<string, boolean> = {};
    for (const b of groupedBuckets) map[b.code] = next;
    setOpenGroups(map);
  };
  const toggleOneGroup = (code: string) => setOpenGroups(prev => ({ ...prev, [code]: !isGroupOpen(code) }));
  const hasFilter = Boolean(group || role || category || onlyWithData || normalizedQuery);
  const { visibleItems } = useProgressiveItems(rows, {
    initialCount: 6, step: 16, interval: 16, resetKey: tab + distribution + group + role + category + String(onlyWithData) + normalizedQuery + String(sort) + viewMode,
  });
  if (!section) return null;

  const indices = tab === "b2" ? [1, 2, 3, 4] : tab === "b3" ? [0, 2, 1, 7] :
    tab === "b4" ? [0, 3, 1, 2, 4, 5] : tab === "b5" ? [1, 0, 2] : section.columns.map((_, index) => index);
  const groupedIndices = tab === "b3" ? [2, 1, 7] : indices;
  const columnLabel = (index: number) => tab === "b2" ? b2Labels[index - 1] :
    tab === "b5" && index === 0 ? "Đang thực hiện" : section.columns[index];
  const heading = tab === "b1" ? "B1 · Người trả lời và mẫu khảo sát" : section.title;
  const reference = tab === "b2" ? "Mẫu số chung" : "Số xã có người trả lời";
  const referenceValue = tab === "b2" ? report.sample.eligible : report.sample.communes;
  const b3Toggle = (row: ReportRow) => setExpanded(current => current === row.id ? null : row.id);

  return <section className="space-y-3 pb-2" aria-label={meta.label}>
    <div className={"flex flex-wrap items-start justify-between gap-2 rounded-xl border border-l-4 px-3.5 py-2 sm:px-4 " + headingTone[tab]}>
      <div>
        <h2 className="text-lg font-bold leading-snug text-[#0e1c2e] sm:text-[21px]">{heading}</h2>
        {tab === "b3" && <details className="mt-1 text-sm text-slate-700 sm:hidden">
          <summary className="cursor-pointer font-semibold">Cách đọc kết quả tự đánh giá</summary>
          <p className="mt-1">{section.note}</p>
        </details>}
        <p className={(tab === "b3" ? "hidden sm:block " : "") + "mt-0.5 text-[14.5px] leading-snug text-slate-600"}>{tab === "b3" ? section.note : meta.hint}</p>
      </div>
      {(tab === "b1" || tab === "b2") && <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-[#12457a]">
        {reference} <span className="ml-1 text-base tabular-nums"><Metric value={referenceValue} /></span>
      </div>}
    </div>

    {tab === "b1" && <>
      <MetricCards items={[
        { label: "Phiếu hợp lệ", value: report.sample.valid, tone: "blue" },
        { label: "Ngoài đối tượng", value: report.sample.outOfScope, tone: "amber" },
        { label: "Đủ điều kiện vào B2–B6", value: report.sample.eligible, tone: "teal" },
        { label: "Phiếu đã loại", value: report.sample.excluded, tone: "slate" },
      ]} />
      <p className="border-l-2 border-blue-300 pl-3 text-[15px] leading-relaxed text-slate-600">
        Phiếu hợp lệ ngoài đối tượng được tính ở B1. B2–B6 dùng nhóm phiếu hợp lệ trong đối tượng. Phiếu chờ thẩm tra được theo dõi tại Tổng quan và Rà soát.
      </p>
      {report.exclusionReasons.length > 0 && <details className="civic-panel rounded-lg px-4 py-2">
        <summary className="cursor-pointer font-semibold text-[#12457a]">Lý do loại phiếu</summary>
        <dl className="mt-2 divide-y divide-slate-100">
          {report.exclusionReasons.map(item => <div key={item.reason} className="flex justify-between gap-3 py-2">
            <dt className="break-words">{item.reason}</dt><dd className="font-bold tabular-nums">{item.count}</dd>
          </div>)}
        </dl>
      </details>}
    </>}

    {tab === "b6" ? <FormatBars section={section} report={report} /> : <>
      {tab === "b3" && <button type="button" aria-expanded={filtersVisible} aria-controls="gap-controls"
        onClick={() => setFiltersVisible(value => !value)}
        className="min-h-11 w-full rounded-xl border bg-white px-3 text-left font-semibold text-blue-900 sm:hidden">
        {filtersVisible ? "Thu gọn bộ lọc" : "Lọc và sắp xếp"}{hasFilter ? " · Đang lọc" : ""}
      </button>}
      <div id="gap-controls" className={(tab === "b3" && !filtersVisible ? "hidden sm:flex" : "flex") + " flex-wrap items-end gap-2.5"}>
        {tab === "b1" && <label className="grid gap-1 text-sm font-semibold text-slate-600">
          Phân tổ theo
          <select aria-label="Phân tổ theo" value={distribution} className={inputClass} onChange={event => setDistribution(event.target.value)}>
            <option value="b1">Cơ quan</option><option value="b1-position">Vị trí việc làm</option><option value="b1-capacity">Tư cách công tác</option>
          </select>
        </label>}
        {tab === "b2" && <label className="grid gap-1 text-sm font-semibold text-slate-600">
          Sắp xếp nhóm công việc
          <select aria-label="Sắp xếp nhóm công việc" value={sort ?? ""} className={inputClass + " max-w-[min(78vw,320px)]"}
            onChange={event => setSort(event.target.value === "" ? null : Number(event.target.value))}>
            <option value="">Theo mã nhóm N01–N16</option>
            {b2Labels.map((label, index) => <option key={label} value={index + 1}>Nhiều nhất · {label}</option>)}
          </select>
        </label>}
        {(tab === "b3" || tab === "b4" || tab === "b5") && <label className="grid gap-1 text-sm font-semibold text-slate-600">
          Nhóm công việc
          <select aria-label="Nhóm công việc" className={inputClass + " max-w-[min(74vw,345px)]"} value={group} onChange={event => {
            setGroup(event.target.value);
            setExpanded(null);
          }}>
            <option value="">Tất cả nhóm</option>
            {groupOptions.map(([code, name]) => <option key={code} value={code}>{code} · {name}</option>)}
          </select>
        </label>}
        {tab === "b3" && <>
          <label className="grid gap-1 text-sm font-semibold text-slate-600">
            Vai trò
            <select aria-label="Vai trò" className={inputClass + " max-w-[min(78vw,240px)]"} value={role} onChange={event => {
              setRole(event.target.value);
              setExpanded(null);
            }}>
              <option value="">Tất cả vai trò</option>
              {roles.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <button type="button" aria-pressed={onlyWithData} onClick={() => { setOnlyWithData(v => !v); setExpanded(null); }}
            className={inputClass + " inline-flex items-center gap-1.5 font-semibold cursor-pointer " + (onlyWithData ? "border-[#12457a] bg-[#eaf2fa] text-[#12457a]" : "")}>
            Chỉ dòng có dữ liệu
          </button>
          <button type="button" aria-pressed={sort === 7} onClick={() => {
            const next = sort === 7 ? null : 7;
            setSort(next);
            if (next !== null) setViewMode("flat");
          }}
            className={inputClass + " inline-flex items-center gap-1.5 font-semibold cursor-pointer " + (sort === 7 ? "border-rose-300 bg-rose-50 text-rose-900" : "")}>
            <ArrowDownUp className="size-4" aria-hidden="true" /> Dưới chuẩn cao nhất
          </button>
        </>}
        {tab === "b4" && <>
          <label className="grid gap-1 text-sm font-semibold text-slate-600">
            Tìm chuyên đề
            <span className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 size-4 text-slate-400" aria-hidden="true" />
              <input type="search" aria-label="Tìm chuyên đề" placeholder="Nhập từ khóa chuyên đề..." value={query}
                onChange={event => {
                  const val = event.target.value;
                  setQuery(val);
                  if (val.trim()) setViewMode("flat");
                }}
                className={inputClass + " w-[min(74vw,240px)] pl-9"} />
            </span>
          </label>
          <button type="button" aria-pressed={sort === 3} onClick={() => setSort(sort === 3 ? null : 3)}
            className={inputClass + " inline-flex items-center gap-2 font-semibold cursor-pointer " + (sort === 3 ? "border-amber-300 bg-amber-50 text-amber-950" : "")}>
            <ArrowDownUp className="size-4" aria-hidden="true" /> Ưu tiên 6 tháng
          </button>
        </>}
        {tab === "b5" && <>
          {categories.length > 0 && <label className="grid gap-1 text-sm font-semibold text-slate-600">
            Phân loại
            <select aria-label="Phân loại khó khăn" className={inputClass + " max-w-[min(74vw,210px)]"} value={category} onChange={event => setCategory(event.target.value)}>
              <option value="">Tất cả phân loại</option>
              {categories.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>}
          <button type="button" aria-pressed={sort === 2} onClick={() => {
            const next = sort === 2 ? null : 2;
            setSort(next);
            if (next !== null) setViewMode("flat");
          }}
            className={inputClass + " inline-flex items-center gap-1.5 font-semibold cursor-pointer " + (sort === 2 ? "border-violet-300 bg-violet-50 text-violet-900" : "")}>
            <ArrowDownUp className="size-4" aria-hidden="true" /> Tỷ lệ cao nhất
          </button>
        </>}
        {canGroup && <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-slate-100/90 p-1 text-sm font-semibold" role="group" aria-label="Chế độ hiển thị">
            <button type="button" aria-pressed={isGrouped} onClick={() => setViewMode("grouped")}
              className={"rounded-md px-2.5 py-1.5 transition-colors cursor-pointer " + (isGrouped ? "bg-white text-[#12457a] shadow-2xs" : "text-slate-600 hover:text-slate-900")}>
              Theo nhóm ({groupedBuckets.length || groupOptions.length})
            </button>
            <button type="button" aria-pressed={!isGrouped} onClick={() => setViewMode("flat")}
              className={"rounded-md px-2.5 py-1.5 transition-colors cursor-pointer " + (!isGrouped ? "bg-white text-[#12457a] shadow-2xs" : "text-slate-600 hover:text-slate-900")}>
              Danh sách phẳng
            </button>
          </div>
          {isGrouped && groupedBuckets.length > 1 && !group && <button type="button" onClick={toggleAllGroups}
            className="min-h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-[#12457a] hover:bg-blue-50 cursor-pointer">
            {allGroupsOpen ? "Thu gọn tất cả" : "Mở tất cả"}
          </button>}
        </div>}
        {hasFilter && <div className="inline-flex min-h-11 items-center gap-2 px-1 text-sm font-semibold text-slate-600" role="status">
          <span className="inline-flex items-center gap-1.5"><ListFilter className="size-4" aria-hidden="true" /> {rows.length} dòng</span>
          <button type="button" onClick={() => { setGroup(""); setRole(""); setCategory(""); setOnlyWithData(false); setQuery(""); setExpanded(null); }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#12457a] hover:bg-blue-50 cursor-pointer">
            <X className="size-3.5" aria-hidden="true" /> Xóa lọc
          </button>
        </div>}
      </div>

      {!rows.length ? <p className="civic-panel rounded-xl p-5 text-slate-600">Chưa có số liệu phù hợp với phạm vi đang xem.</p> : isGrouped ? (
        <div className="space-y-2.5">
          {groupedBuckets.map(bucket => {
            const open = isGroupOpen(bucket.code);
            return <div key={bucket.code} className="civic-panel overflow-hidden rounded-xl border border-slate-200/90">
              <button type="button" aria-expanded={open} onClick={() => toggleOneGroup(bucket.code)}
                className={"flex w-full flex-col items-stretch gap-2 px-3 py-3 text-left transition-colors cursor-pointer sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-4 " +
                  (open ? "bg-[#f2f7fc] border-b border-slate-200" : "bg-white hover:bg-slate-50")}>
                <span className="flex min-w-0 items-start gap-2 sm:flex-1 sm:items-center sm:gap-2.5">
                  <ChevronDown className={"size-4 shrink-0 text-[#12457a] transition-transform " + (open ? "rotate-180" : "-rotate-90")} aria-hidden="true" />
                  <span className="shrink-0 rounded bg-[#12457a] px-2 py-0.5 text-xs font-bold text-white">{bucket.code}</span>
                  <span className="min-w-0 break-words font-bold leading-snug text-[#0e1c2e]">{bucket.name}</span>
                </span>
                <span className="flex min-w-0 flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
                  {groupSummaryChips(tab, bucket.items)}
                </span>
              </button>
              {open && <>
                <div className="divide-y divide-slate-200 md:hidden">
                  {bucket.items.map(row => <article key={row.id} className="space-y-2.5 p-3.5">
                    <GroupLabel row={row} tab={tab} compact />
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      {groupedIndices.map(index => <div key={index} className={"min-w-0 rounded-lg p-2 " + (tab === "b3" && index === 7 ? "bg-rose-50 text-rose-900" : tab === "b4" && index === 3 ? "bg-amber-50 text-amber-900" : "bg-slate-50")}>
                        <dt className="font-medium leading-snug text-slate-600">{columnLabel(index)}</dt>
                        <dd className="mt-1 break-words font-semibold tabular-nums"><Metric value={row.cells[index]} emphasize={tab === "b3" && index === 7} bar={tab === "b3" && index === 7 ? "bg-rose-600" : undefined} /></dd>
                      </div>)}
                    </dl>
                    {tab === "b3" && (countIn(row.cells[2]) === 0
                      ? <p className="text-xs font-medium text-slate-400">Chưa có dữ liệu phân bố</p>
                      : <details className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                        <summary className="cursor-pointer font-semibold text-[#12457a]">Phân bố tự đánh giá và Gap</summary>
                        <div className="mt-2"><DetailsMetrics section={section} row={row} /></div>
                      </details>)}
                  </article>)}
                </div>
                <div className="hidden overflow-clip md:block">
                  <table className="w-full table-fixed border-collapse text-left text-[15px]">
                    <thead className="bg-[#edf3f9]/85 text-[#243a50]">
                      <tr>
                        <th scope="col" className="w-[40%] px-4 py-2.5 font-bold">
                          {tab === "b3" ? "Vai trò" : tab === "b4" ? "Chuyên đề" : "Khó khăn"}
                        </th>
                        {groupedIndices.map(index => <th key={index} scope="col" className={"break-words px-2 py-2.5 text-center font-bold " + (tab === "b3" && index === 7 ? "bg-rose-100 text-rose-950" : tab === "b4" && index === 3 ? "bg-amber-100 text-amber-950" : "")}>
                          {columnLabel(index)}
                        </th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {bucket.items.map(row => <Fragment key={row.id}>
                        <tr className="border-t border-slate-200 align-middle transition-colors hover:bg-slate-50">
                          <th scope="row" className="break-words px-4 py-2.5 text-left">
                            <GroupLabel row={row} tab={tab} compact />
                            {tab === "b3" && (countIn(row.cells[2]) === 0
                              ? <span className="mt-0.5 inline-block text-xs font-medium text-slate-400">Chưa có dữ liệu</span>
                              : <button type="button" aria-expanded={expanded === row.id}
                                onClick={() => b3Toggle(row)} className="mt-0.5 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-[#12457a] hover:underline cursor-pointer">
                                {expanded === row.id ? "Thu gọn" : "Xem phân bố và Gap"} <ChevronDown className={"size-4 " + (expanded === row.id ? "rotate-180" : "")} aria-hidden="true" />
                              </button>)}
                          </th>
                          {groupedIndices.map(index => <td key={index} className={"break-words px-2 py-2.5 text-center font-semibold tabular-nums " +
                            (tab === "b3" && index === 7 ? "bg-rose-50 text-rose-900" : tab === "b4" && index === 3 ? "bg-amber-50 text-amber-950" : "text-slate-700")}>
                            <Metric value={row.cells[index]} emphasize={tab === "b3" && index === 7} bar={tab === "b3" && index === 7 ? "bg-rose-600" : undefined} />
                          </td>)}
                        </tr>
                        {tab === "b3" && expanded === row.id && <tr className="border-t border-slate-200 bg-[#f6f9fc]">
                          <td colSpan={groupedIndices.length + 1} className="p-4"><DetailsMetrics section={section} row={row} /></td>
                        </tr>}
                      </Fragment>)}
                    </tbody>
                  </table>
                </div>
              </>}
            </div>;
          })}
        </div>
      ) : (
        <div className="civic-panel rounded-xl">
          <div className="divide-y divide-slate-200 md:hidden">
            {visibleItems.map(row => <article key={row.id} className="space-y-3 p-3.5">
              <GroupLabel row={row} tab={tab} />
              <dl className="grid grid-cols-2 gap-2.5 text-sm">
                {indices.map(index => <div key={index} className={"min-w-0 rounded-lg p-2 " + (tab === "b2" ? statusTone[index - 1] : tab === "b3" && index === 7 ? "bg-rose-50 text-rose-900" : tab === "b4" && index === 3 ? "bg-amber-50 text-amber-900" : "bg-slate-50")}>
                  <dt className="font-medium leading-snug text-slate-600">{columnLabel(index)}</dt>
                  <dd className="mt-1 break-words font-semibold tabular-nums"><Metric value={row.cells[index]} emphasize={tab === "b3" && index === 7} bar={tab === "b2" ? statusBar[index - 1] : tab === "b3" && index === 7 ? "bg-rose-600" : undefined} /></dd>
                </div>)}
              </dl>
              {tab === "b3" && (countIn(row.cells[2]) === 0
                ? <p className="text-xs font-medium text-slate-400">Chưa có dữ liệu phân bố</p>
                : <details className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <summary className="cursor-pointer font-semibold text-[#12457a]">Phân bố tự đánh giá và Gap</summary>
                  <div className="mt-2"><DetailsMetrics section={section} row={row} /></div>
                </details>)}
            </article>)}
          </div>
          <div className="hidden overflow-clip rounded-xl md:block" tabIndex={0} role="region" aria-label={section.title}>
            <table className="w-full table-fixed border-collapse text-left text-[15px]">
              <thead className="sticky top-0 bg-[#edf3f9] text-[#243a50]">
                <tr>
                  <th scope="col" className="w-[36%] px-4 py-3 font-bold">{tab === "b1" ?
                    (distribution === "b1-position" ? "Vị trí việc làm" : distribution === "b1-capacity" ? "Tư cách công tác" : "Cơ quan") :
                    tab === "b4" ? "Chuyên đề" : tab === "b5" ? "Khó khăn" : "Nhóm công việc"}</th>
                  {indices.map(index => <th key={index} scope="col" className={"break-words px-2 py-3 text-center font-bold " + (tab === "b2" ? statusTone[index - 1] : tab === "b3" && index === 7 ? "bg-rose-100 text-rose-950" : tab === "b4" && index === 3 ? "bg-amber-100 text-amber-950" : "")}>
                    {columnLabel(index)}
                  </th>)}
                </tr>
              </thead>
              <tbody>
                {visibleItems.map(row => <Fragment key={row.id}>
                  <tr className="border-t border-slate-200 align-middle transition-colors hover:bg-slate-50">
                    <th scope="row" className="break-words px-4 py-3 text-left">
                      <GroupLabel row={row} tab={tab} />
                      {tab === "b3" && (countIn(row.cells[2]) === 0
                        ? <span className="mt-1 inline-block text-xs font-medium text-slate-400">Chưa có dữ liệu</span>
                        : <button type="button" aria-expanded={expanded === row.id}
                          onClick={() => b3Toggle(row)} className="mt-1 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-[#12457a] hover:underline">
                          {expanded === row.id ? "Thu gọn" : "Xem phân bố và Gap"} <ChevronDown className={"size-4 " + (expanded === row.id ? "rotate-180" : "")} aria-hidden="true" />
                        </button>)}
                    </th>
                    {indices.map(index => <td key={index} className={"break-words px-2 py-3.5 text-center font-semibold tabular-nums " +
                      (tab === "b2" ? statusTone[index - 1] : tab === "b3" && index === 7 ? "bg-rose-50 text-rose-900" : tab === "b4" && index === 3 ? "bg-amber-50 text-amber-950" : "text-slate-700")}>
                      <Metric value={row.cells[index]} emphasize={tab === "b3" && index === 7} bar={tab === "b2" ? statusBar[index - 1] : tab === "b3" && index === 7 ? "bg-rose-600" : undefined} />
                    </td>)}
                  </tr>
                  {tab === "b3" && expanded === row.id && <tr className="border-t border-slate-200 bg-[#f6f9fc]">
                    <td colSpan={indices.length + 1} className="p-4"><DetailsMetrics section={section} row={row} /></td>
                  </tr>}
                </Fragment>)}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {rows.some(row => row.cells.some(hidden)) && <p className="text-sm text-slate-600">“Ẩn” đánh dấu số liệu đã được bảo vệ theo quy tắc nhóm nhỏ.</p>}
    </>}
  </section>;
}
