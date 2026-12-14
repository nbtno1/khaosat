"use client";

import { UnitSurveyActions } from "@/components/admin/UnitSurveyActions";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Download,
  Search,
  RefreshCw,
} from "lucide-react";
import {
  ProgressCharts,
  ActiveProvinceChartItem,
  SampleQualityChartItem,
  AgencyChartItem,
} from "@/components/admin/ProgressCharts";
import { ProgressSummary, DeploymentStatus } from "@/services/progress-monitoring.service";
import { Select } from "@/components/common/Select";
import { useAdminSession } from "@/components/admin/AdminSession";
import type { SafeProgressReport, SafeCommuneProgressRow } from "@/lib/report-types";

const isPublished = (n: string) => /^\d+(?:[.,]\d+)*$/.test(n);
const numberInReport = (n: string) => Number(n.replace(/[.,]/g, ""));
const display = (n: string) => (n.startsWith("Ẩn") ? "Ẩn" : n);

interface ProvinceTableRow {
  provinceCode: string;
  provinceName: string;
  received: string;
  valid: string;
  communesSurveyed: string;
  totalCommunes: number;
  communeCoverageRate: number | null;
  deploymentStatus: DeploymentStatus | null;
  surveyToken: string | null;
}

export default function AdminDashboardPage() {
  const user = useAdminSession();
  const canManage = user.role === "TECHNICAL_ADMIN";
  const canReview = user.role !== "LOCAL_COORDINATOR";
  const [data, setData] = useState<ProgressSummary | SafeProgressReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortByVolume, setSortByVolume] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<"TABLE" | "COMMUNES" | "CHARTS">("TABLE");

  // Single-province unit commune filter & QR copy state
  const [communeQuery, setCommuneQuery] = useState<string>("");
  const [communeStatusFilter, setCommuneStatusFilter] = useState<"ALL" | "SURVEYED" | "EMPTY">(
    "ALL"
  );

  const fetchProgress = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/progress");
      const json = await res.json();
      if (json.success && json.data) {
        setData(json.data);
      } else {
        setErrorMsg(json.error || "Không thể tải dữ liệu tiến độ.");
      }
    } catch (err) {
      console.error("Error fetching progress data:", err);
      setErrorMsg("Lỗi kết nối máy chủ khi tải dữ liệu tiến độ.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, []);

  const report = data && "kind" in data ? data : null;
  const internal = data && !("kind" in data) ? data : null;

  const received =
    report?.summary[0]?.value ?? internal?.totalSubmissions.toLocaleString("vi-VN") ?? "—";
  const valid =
    report?.summary[1]?.value ?? internal?.totalValid.toLocaleString("vi-VN") ?? "—";
  const pending =
    report?.summary[2]?.value ?? internal?.totalPendingReview.toLocaleString("vi-VN") ?? "—";

  const rows: ProvinceTableRow[] =
    internal?.provinces.map((p) => ({
      provinceCode: p.provinceCode,
      provinceName: p.provinceName,
      received: p.totalSubmissions.toLocaleString("vi-VN"),
      valid: p.validSubmissions.toLocaleString("vi-VN"),
      communesSurveyed: p.communesSurveyed.toLocaleString("vi-VN"),
      totalCommunes: p.totalCommunes,
      communeCoverageRate: p.communeCoverageRate,
      deploymentStatus: p.deploymentStatus,
      surveyToken: p.surveyToken || null,
    })) ??
    (report?.provinces ?? []).map((p) => {
      const covNum =
        isPublished(p.communesSurveyed) && p.totalCommunes > 0
          ? Math.min(
            100,
            Math.round((numberInReport(p.communesSurveyed) / p.totalCommunes) * 1000) / 10
          )
          : null;
      return {
        provinceCode: p.code,
        provinceName: p.name,
        received: p.received,
        valid: p.valid,
        communesSurveyed: p.communesSurveyed,
        totalCommunes: p.totalCommunes,
        communeCoverageRate: covNum,
        deploymentStatus: p.deploymentStatus,
        surveyToken: null,
      };
    });

  const isSingleScope = rows.length === 1;
  const unitKit = report?.unitSurveyKit ?? internal?.unitSurveyKit ?? null;

  const communeRows: SafeCommuneProgressRow[] =
    report?.communeBreakdown ??
    (internal?.communeBreakdown ?? []).map((c) => ({
      code: c.communeCode,
      name: c.name,
      type: c.type,
      hasSubmissions: c.totalSubmissions > 0,
      received: c.totalSubmissions.toLocaleString("vi-VN"),
      valid: c.validSubmissions.toLocaleString("vi-VN"),
    }));

  const surveyedCommuneCountInList = communeRows.filter((c) => c.hasSubmissions).length;
  const emptyCommuneCountInList = communeRows.length - surveyedCommuneCountInList;
  const normCommuneQ = communeQuery.trim().toLocaleLowerCase("vi-VN");
  const filteredCommuneRows = communeRows
    .filter((c) => {
      if (communeStatusFilter === "SURVEYED" && !c.hasSubmissions) return false;
      if (communeStatusFilter === "EMPTY" && c.hasSubmissions) return false;
      if (!normCommuneQ) return true;
      return (
        c.name.toLocaleLowerCase("vi-VN").includes(normCommuneQ) || c.code.includes(normCommuneQ)
      );
    })
    .sort((a, b) => Number(b.hasSubmissions) - Number(a.hasSubmissions) || a.code.localeCompare(b.code));


  const activeProvincesCount =
    internal?.activeProvincesCount ?? report?.coverage.activeProvinces ?? 0;
  const totalProvincesCount =
    internal?.totalProvincesCount ?? report?.coverage.totalProvinces ?? (rows.length || 34);
  const surveyedCommunesStr =
    internal?.totalCommunesSurveyed.toLocaleString("vi-VN") ??
    report?.coverage.surveyedCommunes ??
    "—";
  const totalCommunesCount =
    internal?.totalCommunesNationwide ?? report?.coverage.totalCommunes ?? 3321;

  const singleCommuneCoveragePct =
    isSingleScope && isPublished(surveyedCommunesStr) && totalCommunesCount > 0
      ? (
        Math.round((numberInReport(surveyedCommunesStr) / totalCommunesCount) * 1000) / 10
      ).toLocaleString("vi-VN")
      : null;

  const search = searchQuery.trim().toLocaleLowerCase("vi-VN");
  const filteredProvinces = rows
    .filter(
      (p) =>
        (p.provinceName.toLocaleLowerCase("vi-VN").includes(search) ||
          p.provinceCode.includes(search)) &&
        (statusFilter === "ALL" || p.deploymentStatus === statusFilter)
    )
    .sort((a, b) => {
      if (!sortByVolume) return a.provinceCode.localeCompare(b.provinceCode);
      const countA = isPublished(a.received) ? numberInReport(a.received) : -1;
      const countB = isPublished(b.received) ? numberInReport(b.received) : -1;
      if (countB !== countA) return countB - countA;
      return a.provinceCode.localeCompare(b.provinceCode);
    });

  const deploymentBreakdown = {
    surveying: rows.filter((p) => p.deploymentStatus === "SURVEYING").length,
    closed: rows.filter((p) => p.deploymentStatus === "CLOSED").length,
    notStarted: rows.filter((p) => p.deploymentStatus === "NOT_STARTED").length,
    total: totalProvincesCount,
    surveyedCommunes: display(surveyedCommunesStr),
    totalCommunes: totalCommunesCount,
  };

  const activeProvincesChart: ActiveProvinceChartItem[] =
    internal?.topProvinces.map((p) => ({
      code: p.code,
      name: p.name,
      submissions: p.submissions,
      validSubmissions: p.validSubmissions,
      communesSurveyed: p.communesSurveyed,
      totalCommunes: p.totalCommunes,
      communeCoverageRate: p.communeCoverageRate,
    })) ??
    rows
      .filter((p) => isPublished(p.received) && numberInReport(p.received) > 0)
      .map((p) => ({
        code: p.provinceCode,
        name: p.provinceName,
        submissions: numberInReport(p.received),
        validSubmissions: isPublished(p.valid) ? numberInReport(p.valid) : null,
        communesSurveyed: isPublished(p.communesSurveyed)
          ? numberInReport(p.communesSurveyed)
          : null,
        totalCommunes: p.totalCommunes,
        communeCoverageRate: p.communeCoverageRate,
      }))
      .sort((a, b) => b.submissions - a.submissions)
      .slice(0, 8);

  const sampleQualityItems: SampleQualityChartItem[] = internal
    ? [
      {
        key: "eligible",
        label: "Đủ điều kiện phân tích sâu (B2–B6)",
        count: internal.sampleQuality.eligible,
        hidden: false,
      },
      {
        key: "outOfScope",
        label: "Hợp lệ ngoài phạm vi (Kết thúc sớm)",
        count: internal.sampleQuality.outOfScope,
        hidden: false,
      },
      {
        key: "pending",
        label: "Đang chờ thẩm tra nghi trùng",
        count: internal.sampleQuality.pending,
        hidden: false,
      },
      {
        key: "excluded",
        label: "Đã loại trừ sau đối soát",
        count: internal.sampleQuality.excluded,
        hidden: false,
      },
    ]
    : (report?.sampleQuality ?? []).map((q) => ({
      key: q.key,
      label: q.label,
      count: isPublished(q.count) ? numberInReport(q.count) : 0,
      hidden: !isPublished(q.count),
    }));

  const agencyItems: AgencyChartItem[] = internal
    ? internal.agencyDistribution.map((a) => ({
      code: a.code,
      name: a.name,
      count: a.count,
      hidden: false,
    }))
    : (report?.agencyDistribution ?? []).map((a) => ({
      code: a.code,
      name: a.name,
      count: isPublished(a.count) ? numberInReport(a.count) : 0,
      hidden: !isPublished(a.count),
    }));

  const totalReceivedNum = isPublished(received) ? numberInReport(received) : 0;
  const totalValidNum = isPublished(valid) ? numberInReport(valid) : 0;
  const validRate =
    totalReceivedNum > 0 ? Math.round((totalValidNum / totalReceivedNum) * 100) : null;
  const ringDash = Math.round(((validRate ?? 0) / 100) * 126);
  const ReviewCard = canReview ? Link : "div";

  return (
    <div className="h-full flex flex-col px-5 sm:px-8 pt-4 pb-4 max-w-[1440px] w-full mx-auto overflow-y-auto sm:overflow-hidden gap-3.5 sm:gap-4">
      {/* 1. Page Header */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[27px] font-bold text-[#0e1c2e] tracking-[-0.03em] leading-tight">
            Tổng quan tình hình thu thập khảo sát
          </h1>
          {!canManage && (
            <p className="text-[14.5px] text-slate-500 mt-0.5">
              {(report?.scope || user.organization) +
                (report ? " · Số liệu đã bảo vệ nhóm nhỏ" : "")}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-end flex-wrap">
          {isSingleScope && unitKit && <UnitSurveyActions unitKit={unitKit} />}

          {canManage && (
            <Link
              href="/admin/campaigns"
              className="h-[42px] px-4 rounded-[10px] civic-btn-primary inline-flex items-center gap-2 text-[14.5px] font-semibold"
            >
              <Download className="w-[17px] h-[17px]" />
              <span>Tải 34 Mã QR</span>
            </Link>
          )}
          {!canManage && !isSingleScope && (
            <Link
              href="/admin/guide"
              className="inline-flex h-[40px] items-center rounded-[10px] border border-slate-300 bg-white px-3.5 text-[14.5px] font-semibold text-[#12457a] hover:bg-slate-50"
            >
              Cách đọc kết quả
            </Link>
          )}

          <button
            type="button"
            onClick={fetchProgress}
            disabled={isLoading}
            className="w-[40px] h-[40px] rounded-[10px] bg-white border border-slate-300/90 hover:border-slate-400 hover:bg-slate-50 text-slate-700 inline-flex items-center justify-center shadow-xs transition-all cursor-pointer active:scale-95"
            title="Làm mới số liệu"
            aria-label="Làm mới số liệu"
          >
            <RefreshCw
              className={`w-[17px] h-[17px] ${isLoading ? "animate-spin text-[#12457a]" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* 2. Four Executive KPI Cards */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Phiếu đã tiếp nhận */}
        <div className="civic-kpi relative rounded-[14px] px-5 py-3.5 flex items-center justify-between gap-3 overflow-hidden">
          <span className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#12457a] to-[#3b82f6]" />
          <div>
            <div className="text-[14px] font-semibold text-slate-500">Phiếu đã tiếp nhận</div>
            <div className="text-[30px] sm:text-[34px] font-bold text-[#0e1c2e] leading-tight mt-0.5 tabular-nums tracking-[-0.03em]">
              {display(received)}
            </div>
            <div className="text-[12.5px] text-slate-400 mt-0.5">Tổng lượt gửi về hệ thống</div>
          </div>
          <svg
            className="hidden sm:block shrink-0"
            width="68"
            height="38"
            viewBox="0 0 78 42"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="kpiSpark" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M2 34 C14 30, 22 26, 32 22 C44 17, 54 14, 76 6 L76 40 L2 40 Z"
              fill="url(#kpiSpark)"
            />
            <path
              d="M2 34 C14 30, 22 26, 32 22 C44 17, 54 14, 76 6"
              stroke="#1d4ed8"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="75" cy="6.5" r="3" fill="#1d4ed8" />
          </svg>
        </div>

        {/* Card 2: Phiếu hợp lệ */}
        <div className="civic-kpi relative rounded-[14px] px-5 py-3.5 flex items-center justify-between gap-3 overflow-hidden">
          <span className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#157347] to-[#22c55e]" />
          <div>
            <div className="text-[14px] font-semibold text-slate-500">Phiếu hợp lệ</div>
            <div className="text-[30px] sm:text-[34px] font-bold text-[#12633c] leading-tight mt-0.5 tabular-nums tracking-[-0.03em]">
              {display(valid)}
            </div>
            <div className="text-[12.5px] text-slate-400 mt-0.5">Đưa vào tổng hợp báo cáo B1</div>
          </div>
          {validRate !== null && (
            <svg
              className="hidden sm:block shrink-0"
              width="46"
              height="46"
              viewBox="0 0 50 50"
              aria-hidden="true"
            >
              <circle cx="25" cy="25" r="20" fill="none" stroke="#e2f3ea" strokeWidth="5" />
              <circle
                cx="25"
                cy="25"
                r="20"
                fill="none"
                stroke="#16a34a"
                strokeWidth="5"
                strokeDasharray={`${ringDash} 126`}
                strokeLinecap="round"
                transform="rotate(-90 25 25)"
              />
              <text
                x="25"
                y="29"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill="#12633c"
              >
                {validRate}%
              </text>
            </svg>
          )}
        </div>

        {/* Card 3: Cần rà soát trùng */}
        <ReviewCard
          href="/admin/reviews/duplicates"
          className="civic-kpi relative rounded-[14px] px-5 py-3.5 flex items-center justify-between gap-3 overflow-hidden hover:border-amber-400 group"
        >
          <span className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#b45309] to-[#f59e0b]" />
          <div>
            <div className="text-[14px] font-semibold text-slate-500 group-hover:text-amber-800 transition-colors">
              Cần rà soát trùng
            </div>
            <div className="text-[30px] sm:text-[34px] font-bold text-[#a14a07] leading-tight mt-0.5 tabular-nums tracking-[-0.03em]">
              {display(pending)}
            </div>
            <div className="text-[12.5px] text-slate-400 mt-0.5">
              {canReview ? "Bấm để mở bàn thẩm tra" : "Đang chờ Trường / Cục đối soát"}
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-[12.5px] font-semibold shrink-0">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            {isPublished(pending) && numberInReport(pending) > 0
              ? "Chờ duyệt"
              : pending === "0"
                ? "Ổn định"
                : "Theo phạm vi"}
          </span>
        </ReviewCard>

        {/* Card 4: Tỉnh, thành đã có phiếu (Toàn quốc) HOẶC Xã, phường đã có phiếu (Đơn vị 1 tỉnh) */}
        <div
          onClick={() => {
            if (isSingleScope && communeRows.length > 0) setViewMode("COMMUNES");
          }}
          className={`civic-kpi relative rounded-[14px] px-5 py-3.5 flex items-center justify-between gap-2 overflow-hidden ${isSingleScope && communeRows.length > 0 ? "cursor-pointer hover:border-indigo-400" : ""
            }`}
        >
          <span className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#3730a3] to-[#6366f1]" />
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-slate-500">
              {isSingleScope ? "Xã, phường đã có phiếu" : "Tỉnh, thành đã có phiếu"}
            </div>
            {isSingleScope ? (
              <>
                <div className="text-[30px] sm:text-[34px] font-bold text-[#0e1c2e] leading-tight mt-0.5 tabular-nums tracking-[-0.03em]">
                  {display(surveyedCommunesStr)}
                  <span className="text-[16px] font-semibold text-slate-400 ml-1">
                    / {totalCommunesCount.toLocaleString("vi-VN")}
                  </span>
                </div>
                <div className="text-[12.5px] text-indigo-700 font-medium mt-0.5">
                  {singleCommuneCoveragePct
                    ? `Độ phủ ${singleCommuneCoveragePct}% · Bấm xem ${totalCommunesCount} xã`
                    : "Độ phủ đơn vị hành chính cấp xã"}
                </div>
              </>
            ) : (
              <>
                <div className="text-[30px] sm:text-[34px] font-bold text-[#0e1c2e] leading-tight mt-0.5 tabular-nums tracking-[-0.03em]">
                  {activeProvincesCount}
                  <span className="text-[16px] font-semibold text-slate-400 ml-1">
                    / {totalProvincesCount}
                  </span>
                </div>
                <div className="text-[12.5px] text-indigo-700 font-medium mt-0.5">
                  Tại {display(surveyedCommunesStr)} /{" "}
                  {totalCommunesCount.toLocaleString("vi-VN")} xã, phường
                </div>
              </>
            )}
          </div>
          <svg
            className="hidden 2xl:block shrink-0"
            width="48"
            height="32"
            viewBox="0 0 58 36"
            fill="none"
            aria-hidden="true"
          >
            <rect x="2" y="22" width="7" height="14" rx="2.5" fill="#c7d2fe" />
            <rect x="13" y="16" width="7" height="20" rx="2.5" fill="#a5b4fc" />
            <rect x="24" y="19" width="7" height="17" rx="2.5" fill="#818cf8" />
            <rect x="35" y="10" width="7" height="26" rx="2.5" fill="#6366f1" />
            <rect x="46" y="4" width="7" height="32" rx="2.5" fill="#4338ca" />
          </svg>
        </div>
      </div>

      {/* 3. Data Workspace Panel (Zero-Page-Scroll, internal scroll) */}
      <div className="flex-1 min-h-[19rem] sm:min-h-0 civic-panel rounded-[16px] flex flex-col overflow-hidden">
        {/* Toolbar with Modern Underline Tabs */}
        <div className="shrink-0 px-5 sm:px-6 min-h-[54px] border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 py-2 lg:py-0 bg-gradient-to-b from-white to-[#fbfcfe]">
          <div className="flex items-center gap-5 h-[42px] lg:h-[54px] overflow-x-auto">
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              className={`relative h-full inline-flex items-center text-[15px] transition-colors cursor-pointer whitespace-nowrap ${viewMode === "TABLE"
                  ? "text-[#0f3d6e] font-bold"
                  : "text-slate-500 font-semibold hover:text-slate-800"
                }`}
            >
              {isSingleScope
                ? "Tổng hợp địa bàn"
                : `Bảng theo dõi địa bàn (${filteredProvinces.length})`}
              {viewMode === "TABLE" && (
                <span className="absolute left-0 right-0 bottom-0 h-[3px] rounded-t-full bg-gradient-to-r from-[#0f3d6e] to-[#2563eb]" />
              )}
            </button>

            {isSingleScope && communeRows.length > 0 && (
              <button
                type="button"
                onClick={() => setViewMode("COMMUNES")}
                className={`relative h-full inline-flex items-center gap-1.5 text-[15px] transition-colors cursor-pointer whitespace-nowrap ${viewMode === "COMMUNES"
                    ? "text-[#0f3d6e] font-bold"
                    : "text-slate-500 font-semibold hover:text-slate-800"
                  }`}
              >
                <span>Độ phủ {communeRows.length} xã, phường</span>
                <span className="px-1.5 py-0.5 rounded-full text-[11.5px] font-bold bg-indigo-50 text-indigo-700">
                  {surveyedCommuneCountInList}/{communeRows.length}
                </span>
                {viewMode === "COMMUNES" && (
                  <span className="absolute left-0 right-0 bottom-0 h-[3px] rounded-t-full bg-gradient-to-r from-[#0f3d6e] to-[#2563eb]" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setViewMode("CHARTS")}
              className={`relative h-full inline-flex items-center text-[15px] transition-colors cursor-pointer whitespace-nowrap ${viewMode === "CHARTS"
                  ? "text-[#0f3d6e] font-bold"
                  : "text-slate-500 font-semibold hover:text-slate-800"
                }`}
            >
              {isSingleScope ? "Biểu đồ cơ cấu mẫu" : "Biểu đồ tổng quan"}
              {viewMode === "CHARTS" && (
                <span className="absolute left-0 right-0 bottom-0 h-[3px] rounded-t-full bg-gradient-to-r from-[#0f3d6e] to-[#2563eb]" />
              )}
            </button>
          </div>

          {!isSingleScope && viewMode === "TABLE" && (
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
              <div className="relative flex-1 min-w-[165px] lg:w-[195px] xl:w-[235px]">
                <Search className="w-[17px] h-[17px] absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm tỉnh, thành..."
                  aria-label="Tìm tỉnh, thành phố"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-[38px] pl-9 pr-3 rounded-[10px] border-[1.5px] border-slate-300 bg-[#f8fafc] hover:bg-white focus:bg-white text-[14.5px] text-[#0e1c2e] focus:outline-none focus:border-[#12457a] focus:ring-4 focus:ring-[#12457a]/12 transition-all"
                />
              </div>

              <div className="min-w-[158px]">
                <Select
                  sizeVariant="sm"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="SURVEYING">Đang khảo sát</option>
                  <option value="CLOSED">Đã đóng đợt</option>
                  <option value="NOT_STARTED">Chưa triển khai</option>
                </Select>
              </div>

              <button
                type="button"
                aria-pressed={sortByVolume}
                onClick={() => setSortByVolume((v) => !v)}
                className={`h-[38px] px-2.5 rounded-[10px] border text-[13.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${sortByVolume
                    ? "border-[#b7cde2] bg-[#edf5fc] text-[#12457a]"
                    : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
              >
                {sortByVolume ? "Xếp: Có phiếu trước" : "Xếp: Mã tỉnh"}
              </button>
            </div>
          )}

          {isSingleScope && viewMode === "COMMUNES" && (
            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2">
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCommuneStatusFilter("ALL")}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${communeStatusFilter === "ALL"
                      ? "bg-white text-[#12457a] shadow-2xs"
                      : "text-slate-600"
                    }`}
                >
                  Tất cả ({communeRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCommuneStatusFilter("EMPTY")}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${communeStatusFilter === "EMPTY"
                      ? "bg-white text-amber-800 shadow-2xs"
                      : "text-slate-600"
                    }`}
                >
                  Chưa có phiếu ({emptyCommuneCountInList})
                </button>
                <button
                  type="button"
                  onClick={() => setCommuneStatusFilter("SURVEYED")}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${communeStatusFilter === "SURVEYED"
                      ? "bg-white text-emerald-800 shadow-2xs"
                      : "text-slate-600"
                    }`}
                >
                  Đã có phiếu ({surveyedCommuneCountInList})
                </button>
              </div>

              <div className="relative w-52">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm xã, phường, mã..."
                  value={communeQuery}
                  onChange={(e) => setCommuneQuery(e.target.value)}
                  className="w-full h-[36px] pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-[14px] focus:outline-none focus:border-[#12457a]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Error state */}
        {errorMsg && (
          <div className="p-6 text-center text-[15.5px] text-rose-700 bg-rose-50/70 border-b border-rose-200 flex items-center justify-center gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={fetchProgress}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-800 font-semibold text-[14px] hover:bg-rose-50 cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* VIEW 1: PROVINCE TABLE */}
        {viewMode === "TABLE" && (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#f4f7fb] z-10 text-slate-600 text-[14px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3.5 whitespace-nowrap">Tỉnh, thành phố</th>
                  <th className="py-3 px-3 whitespace-nowrap">Độ phủ xã, phường</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Phiếu tiếp nhận</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Phiếu hợp lệ</th>
                  <th className="py-3 px-3 whitespace-nowrap">Trạng thái triển khai</th>
                  <th className="py-3 px-3.5 text-right whitespace-nowrap">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filteredProvinces.length === 0 && !isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500 text-[15.5px]">
                      Không tìm thấy địa phương nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredProvinces.map((prov) => {
                    const covPct = prov.communeCoverageRate;
                    return (
                      <tr
                        key={prov.provinceCode}
                        className="hover:bg-[#f5f9ff] transition-colors duration-150"
                      >
                        <td className="py-3 px-3.5 font-semibold text-[#0e1c2e] whitespace-nowrap">
                          <span className="inline-block w-6 font-mono text-[13px] text-slate-400 font-semibold">
                            {prov.provinceCode}
                          </span>
                          <span>{prov.provinceName}</span>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-24 tabular-nums text-[14.5px]">
                              <strong className="font-semibold text-[#0e1c2e]">
                                {display(prov.communesSurveyed)}
                              </strong>
                              {prov.totalCommunes > 0 && (
                                <span className="text-slate-400"> / {prov.totalCommunes} xã</span>
                              )}
                            </div>
                            {covPct !== null && (
                              <div className="hidden md:flex items-center gap-1.5">
                                <div
                                  aria-hidden="true"
                                  className="w-16 bg-[#e8eef5] rounded-full h-2 overflow-hidden"
                                >
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${covPct > 0
                                        ? "bg-gradient-to-r from-[#0f3d6e] to-[#2563eb]"
                                        : "bg-transparent"
                                      }`}
                                    style={{
                                      width: `${covPct > 0 ? Math.min(100, Math.max(5, covPct)) : 0}%`,
                                    }}
                                  />
                                </div>
                                <span className="text-[13px] font-semibold text-slate-500 w-10 text-right tabular-nums">
                                  {covPct.toLocaleString("vi-VN")}%
                                </span>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                          <strong className="font-bold text-[#0e1c2e]">
                            {display(prov.received)}
                          </strong>
                        </td>

                        <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-[#12633c]">
                            {display(prov.valid)}
                          </span>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          {prov.deploymentStatus === null ? (
                            <span className="text-slate-500">Ẩn</span>
                          ) : prov.deploymentStatus === "SURVEYING" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-semibold bg-[#e8f2fc] text-[#0f3d6e]">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                              Đang khảo sát
                            </span>
                          ) : prov.deploymentStatus === "CLOSED" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-semibold bg-emerald-50 text-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                              Đã đóng đợt
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[13px] font-medium bg-slate-100 text-slate-500">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              Chưa triển khai
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3.5 text-right whitespace-nowrap text-[14px] font-semibold">
                          {isSingleScope && communeRows.length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() => setViewMode("COMMUNES")}
                                className="text-indigo-700 hover:underline cursor-pointer"
                              >
                                Xem {communeRows.length} xã
                              </button>
                              <span className="mx-2 text-slate-300">·</span>
                            </>
                          )}
                          <Link
                            href={`/admin/analytics?provinceCode=${prov.provinceCode}`}
                            className="text-[#12457a] hover:underline"
                          >
                            Báo cáo B1–B6
                          </Link>
                          {prov.surveyToken && (
                            <>
                              <span className="mx-2 text-slate-300">·</span>
                              <a
                                href={`/khao-sat/${prov.surveyToken}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#12457a] hover:underline"
                              >
                                Mở phiếu
                              </a>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 2: COMMUNE COVERAGE TABLE (For Single-Province Unit Account) */}
        {isSingleScope && viewMode === "COMMUNES" && (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#f4f7fb] z-10 text-slate-600 text-[14px] font-bold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 w-24 whitespace-nowrap">Mã xã</th>
                  <th className="py-3 px-4">Tên Xã / Phường / Đặc khu</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">Phân loại</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Phiếu tiếp nhận</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Phiếu hợp lệ</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Trạng thái tham gia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[14.5px]">
                {filteredCommuneRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      Không tìm thấy xã/phường nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredCommuneRows.map((c) => (
                    <tr key={c.code} className="hover:bg-[#f5f9ff] transition-colors">
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-500">{c.code}</td>
                      <td className="py-2.5 px-4 font-semibold text-[#0e1c2e]">{c.name}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[12.5px] font-semibold ${c.type === "Phường"
                              ? "bg-blue-50 text-blue-800"
                              : "bg-slate-100 text-slate-700"
                            }`}
                        >
                          {c.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#0e1c2e]">
                        {display(c.received)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#12633c]">
                        {display(c.valid)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {c.hasSubmissions ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12.5px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            Đã có phiếu
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12.5px] font-medium bg-amber-50/70 text-amber-800 border border-amber-200/70">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Chưa có phiếu
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* VIEW 3: CHARTS VIEW */}
        {viewMode === "CHARTS" && (
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
            {data ? (
              <ProgressCharts
                isSingleScope={isSingleScope}
                dailyTimeline={internal?.dailyTimeline ?? null}
                activeProvinces={activeProvincesChart}
                deploymentBreakdown={deploymentBreakdown}
                sampleQuality={sampleQualityItems}
                agencyDistribution={agencyItems}
                totalReceived={totalReceivedNum}
                totalValid={totalValidNum}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-[15.5px]">
                Đang tải dữ liệu biểu đồ...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
