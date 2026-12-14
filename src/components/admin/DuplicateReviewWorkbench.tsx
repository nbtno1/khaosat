"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAdminSession } from "@/components/admin/AdminSession";
import { useProgressiveItems } from "@/hooks/useProgressiveItems";
import type { SchoolDuplicateCase } from "@/lib/duplicate-review-contract";
import { DuplicateReviewExplanation } from "./DuplicateReviewExplanation";
import { ReviewDecisionHistory } from "./ReviewDecisionHistory";
import {
  DuplicateGroupItem,
} from "@/services/duplicate-detection.service";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Building,
  User,
  Filter,
  Search,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldCheck,
  FileText,
} from "lucide-react";

type InternalResponse = DuplicateGroupItem["responses"][number];
type ReviewResponse = Pick<InternalResponse, "_id" | "reviewStatus" | "reviewRevision" | "reviewHistory"> & {
  reviewed: boolean;
  detail?: InternalResponse;
  sameFormatsAsFirst?: boolean | null;
  timeGapLabel?: string;
  experienceLabel?: string;
  part3ComparisonLabel?: string;
};
type ReviewGroup = Pick<DuplicateGroupItem, "duplicateGroupId" | "count" | "provinceName" | "communeName" | "agencyName" | "positionTitle"> & {
  campaign?: string;
  responses: ReviewResponse[];
};
const shownCount = (value: number | string) => typeof value === "number" ? value.toLocaleString("vi-VN") : value.startsWith("Ẩn") ? "Ẩn" : value;

export function DuplicateReviewWorkbench() {
  const canOverride = useAdminSession().role === "TECHNICAL_ADMIN";
  const [groups, setGroups] = useState<ReviewGroup[]>([]);
  const [stats, setStats] = useState<{
    totalSuspected: number | string;
    pendingReview: number | string;
    resolvedValid: number | string;
    resolvedExcluded: number | string;
  }>({
    totalSuspected: 0,
    pendingReview: 0,
    resolvedValid: 0,
    resolvedExcluded: 0,
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);

  const [target, setTarget] = useState<{ id: string; decision: 'VALID' | 'EXCLUDED'; revision: number; override: boolean } | null>(null);
  const [reason, setReason] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (target && !dialog.current?.open) dialog.current?.showModal();
    if (!target && dialog.current?.open) dialog.current.close();
  }, [target]);

  // Fetch Duplicate Groups
  const fetchDuplicates = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      if (canOverride) {
        const query = selectedStatus === "ALL" ? "" : "?status=" + selectedStatus;
        const response = await fetch("/api/admin/reviews/duplicates" + query);
        const body = await response.json();
        if (!response.ok || !body.success) throw new Error("Chưa tải được nhóm nghi trùng.");
        const items: DuplicateGroupItem[] = body.data.groups;
        setGroups(items.map(group => ({
          ...group,
          responses: group.responses.map(item => ({
            _id: item._id, reviewStatus: item.reviewStatus, reviewRevision: item.reviewRevision,
            reviewHistory: item.reviewHistory, reviewed: Boolean(item.reviewedAt), detail: item,
          })),
        })));
        setStats(body.data.stats);
      } else {
        const responses = await Promise.all([
          fetch("/api/admin/reviews/duplicates/cases"),
          fetch("/api/admin/reviews/duplicates/overview"),
        ]);
        const [cases, overview] = await Promise.all(responses.map(response => response.json()));
        if (responses.some(response => !response.ok) || !cases.success || !overview.success) {
          throw new Error("Chưa tải được nhóm nghi trùng.");
        }
        const items: SchoolDuplicateCase[] = cases.data;
        const values: string[] = overview.data.map((item: { value: string }) => item.value);
        setGroups(items.map(item => ({
          duplicateGroupId: item.id, count: item.responses.length, campaign: item.campaign,
          provinceName: item.provinceName, communeName: item.communeName,
          agencyName: item.agencyName, positionTitle: item.positionTitle,
          responses: item.responses.map(response => ({
            _id: response.id, reviewStatus: response.status, reviewRevision: response.revision,
            reviewHistory: response.history, reviewed: response.reviewed, sameFormatsAsFirst: response.sameFormatsAsFirst,
            timeGapLabel: response.timeGapLabel, experienceLabel: response.experienceLabel, part3ComparisonLabel: response.part3ComparisonLabel,
          })),
        })));
        const parsedTotals = values.slice(0, 3).map((v) => {
          const clean = String(v).replaceAll(".", "").trim();
          return /^\d+$/.test(clean) ? Number(clean) : null;
        });
        const totalSuspected: number | string =
          parsedTotals.length === 3 && parsedTotals.every((n): n is number => n !== null)
            ? parsedTotals.reduce((sum, n) => sum + n, 0)
            : "—";
        setStats({ totalSuspected, pendingReview: values[0], resolvedValid: values[1], resolvedExcluded: values[2] });
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Chưa tải được nhóm nghi trùng.");
    } finally {
      setIsLoading(false);
    }
  }, [canOverride, selectedStatus]);

  useEffect(() => {
    fetchDuplicates();
  }, [fetchDuplicates]);

  function openDecision(record: ReviewResponse, decision: 'VALID' | 'EXCLUDED') {
    if (record.reviewed && !canOverride) return;
    setReason('');
    setDecisionError('');
    setTarget({ id: record._id, decision, revision: record.reviewRevision ?? 0, override: record.reviewed });
  }

  async function confirmDecision() {
    if (!target || !reason.trim()) return;
    setIsProcessing(true);
    setDecisionError('');
    try {
      const response = await fetch('/api/admin/reviews/duplicates/' + target.id + '/decision', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: target.decision, reason: reason.trim(), expectedRevision: target.revision }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        if (response.status === 409) {
          await fetchDuplicates();
          throw Error("Phiếu vừa được cập nhật. Lý do đã nhập vẫn được giữ để đối chiếu với quyết định mới.");
        }
        throw Error(result.error?.message || 'Chưa cập nhật được quyết định.');
      }
      setTarget(null);
      setNotice(target.override ? "Đã sửa quyết định. Lịch sử thẩm tra đã được cập nhật." : "Đã chốt quyết định thẩm tra.");
      await fetchDuplicates();
    } catch (error) {
      setDecisionError(error instanceof Error ? error.message : 'Chưa cập nhật được quyết định.');
    } finally {
      setIsProcessing(false);
    }
  }

  // Filtered groups by search (prioritize comparable groups with >= 2 responses first)
  const filteredGroups = groups
    .filter((g) => {
      if (!canOverride && selectedStatus !== "ALL" && !g.responses.some(item => selectedStatus === "PENDING_REVIEW"
        ? !item.reviewed : item.reviewed && item.reviewStatus === selectedStatus)) return false;
      const s = searchTerm.trim().toLocaleLowerCase("vi-VN");
      return (
        g.communeName.toLowerCase().includes(s) ||
        g.provinceName.toLowerCase().includes(s) ||
        g.agencyName.toLowerCase().includes(s) ||
        g.positionTitle.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => Number(b.count >= 2) - Number(a.count >= 2) || b.count - a.count);

  const { visibleItems } = useProgressiveItems(filteredGroups, { initialCount: 8, step: 12, interval: 16, resetKey: selectedStatus + searchTerm });

  return (
    <div className="h-full flex flex-col overflow-hidden gap-3.5">
      {/* Header & Tiêu đề Phân hệ */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0e1c2e] tracking-[-0.03em] leading-snug">
            Rà soát Phiếu Nghi trùng
          </h1>
          <p className="text-[15px] text-slate-500">
            Mở nhóm để xem phiếu đối chiếu và căn cứ trước khi quyết định tính hoặc loại khỏi tổng hợp.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchDuplicates}
          disabled={isLoading || isProcessing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-[15px] font-bold shadow-2xs transition-all cursor-pointer self-start sm:self-center"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-sky-600" : ""}`} />
          <span>Làm mới danh sách</span>
        </button>
      </div>

      {loadError && <p role="alert" className="shrink-0 rounded-lg bg-rose-50 p-3 text-rose-900">{loadError}</p>}

      {notice && <p role="status" className="shrink-0 rounded-lg bg-emerald-50 p-3 text-emerald-900">{notice}</p>}

      {/* Thẻ Thống kê 4 Chỉ số cốt lõi */}
      <div className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-0.5">
          <div className="text-[13.5px] font-semibold text-slate-500 uppercase tracking-wider">
            Tổng phiếu nghi trùng
          </div>
          <div className="text-[28px] sm:text-[32px] font-bold tabular-nums tracking-[-0.025em] text-slate-900">{shownCount(stats.totalSuspected)}</div>
          <div className="text-[13.5px] text-slate-400">Khớp 4 tiêu chí nghiệp vụ</div>
        </div>

        <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200 shadow-2xs space-y-0.5">
          <div className="text-[13.5px] font-semibold text-amber-800 uppercase flex items-center gap-1 tracking-wider">
            <Clock className="w-3 h-3 text-amber-600" />
            <span>Chờ thẩm tra</span>
          </div>
          <div className="text-[28px] sm:text-[32px] font-bold tabular-nums tracking-[-0.025em] text-amber-900">{shownCount(stats.pendingReview)}</div>
          <div className="text-[13.5px] text-amber-700">Cần chuyên viên xử lý</div>
        </div>

        <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-200 shadow-2xs space-y-0.5">
          <div className="text-[13.5px] font-semibold text-emerald-800 uppercase flex items-center gap-1 tracking-wider">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Đã chấp nhận (Tính)</span>
          </div>
          <div className="text-[28px] sm:text-[32px] font-bold tabular-nums tracking-[-0.025em] text-emerald-900">{shownCount(stats.resolvedValid)}</div>
          <div className="text-[13.5px] text-emerald-700">Đưa vào tổng hợp B2-B6</div>
        </div>

        <div className="bg-rose-50 p-3.5 rounded-xl border border-rose-200 shadow-2xs space-y-0.5">
          <div className="text-[13.5px] font-semibold text-rose-800 uppercase flex items-center gap-1 tracking-wider">
            <XCircle className="w-3 h-3 text-rose-600" />
            <span>Đã loại trừ</span>
          </div>
          <div className="text-[28px] sm:text-[32px] font-bold tabular-nums tracking-[-0.025em] text-rose-900">{shownCount(stats.resolvedExcluded)}</div>
          <div className="text-[13.5px] text-rose-700">Thống kê lý do tại Bảng B1</div>
        </div>
      </div>

      {/* Thanh Lọc & Tìm kiếm */}
      <div className="shrink-0 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[15px] font-semibold text-slate-500 flex items-center gap-1 mr-1">
            <Filter className="w-3.5 h-3.5" />
            Lọc trạng thái:
          </span>
          {[
            { id: "ALL", label: "Tất cả" },
            { id: "PENDING_REVIEW", label: "Chờ thẩm tra" },
            { id: "VALID", label: "Đã duyệt hợp lệ" },
            { id: "EXCLUDED", label: "Đã loại trừ" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedStatus(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-[15px] font-semibold transition-all cursor-pointer ${selectedStatus === tab.id
                  ? "bg-sky-700 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Tìm theo xã, tỉnh, đơn vị..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-1 text-[15px] text-slate-800 focus:bg-white focus:border-sky-600 focus:ring-1 focus:ring-sky-600"
          />
        </div>
      </div>

      {/* Danh sách các nhóm nghi trùng - CUỘN ĐỘC LẬP NỘI BỘ */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        <div className="mb-3"><DuplicateReviewExplanation /></div>
        {isLoading ? (
          <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-500 text-[16px]">
            Đang tải danh sách các nhóm phiếu nghi trùng...
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="bg-white p-12 rounded-xl border border-slate-200 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto" />
            <div className="text-base font-bold text-slate-800">
              Không có phiếu nào cần rà soát trong danh mục này
            </div>
            <p className="text-[15px] text-slate-500">
              Không có nhóm phù hợp với bộ lọc hoặc không có phiếu được gắn cờ.
            </p>
          </div>
        ) : (
          <div className="space-y-3 pb-4">
            {visibleItems.map((group) => {
              const isExpanded = expandedGroupId === group.duplicateGroupId;
              const hasPending = group.responses.some(
                (r) => canOverride ? r.reviewStatus === "PENDING_REVIEW" : !r.reviewed
              );

              return (
                <div
                  key={group.duplicateGroupId}
                  className={`bg-white rounded-xl border transition-all shadow-sm overflow-hidden ${hasPending ? "border-amber-300 ring-1 ring-amber-200" : "border-slate-200"
                    }`}
                >
                  {/* Header Nhóm nghi trùng */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/60 border-b border-slate-100">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded text-[15px] font-bold bg-amber-100 text-amber-900 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-700" />
                          Nhóm nghi trùng ({group.count} phiếu)
                        </span>
                        <span className="text-[15px] font-semibold text-slate-600">
                          {group.communeName}, {group.provinceName}
                        </span>
                      </div>

                      <h3 className="text-[16px] sm:text-base font-bold text-slate-900">
                        {group.agencyName} —{" "}
                        <span className="text-sky-800">{group.positionTitle}</span>
                      </h3>

                      <p className="text-sm text-slate-600">{group.campaign ? group.campaign + " · " : ""}Cùng đợt, xã/phường, cơ quan, vị trí và trạng thái Câu 6.</p>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-center">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedGroupId((prev) =>
                            prev === group.duplicateGroupId ? null : group.duplicateGroupId
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-white text-slate-700 text-[15px] font-semibold flex items-center gap-1"
                      >
                        <span>{isExpanded ? "Thu gọn so sánh" : "So sánh chi tiết"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Side-by-side Diff View khi bung chi tiết */}
                  {isExpanded && (
                    <div className="p-4 sm:p-6 space-y-4">
                      <div className="text-[15px] font-semibold text-slate-700 uppercase tracking-wide">
                        Đối chiếu căn cứ · {group.responses.length} phiếu
                      </div>

                      <p className="text-sm text-slate-600">{group.responses.length < 2 ? "Chưa có đủ hai phiếu để đối chiếu trong nhóm này." : "Nếu chưa đủ căn cứ, giữ trạng thái chờ rà soát. "}</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {group.responses.map((res, rIdx) => {
                          const detail = res.detail;
                          const isValid = res.reviewStatus === "VALID" && (canOverride || res.reviewed);
                          const isExcluded = res.reviewStatus === "EXCLUDED";

                          return (
                            <div
                              key={res._id}
                              className={`rounded-xl border p-4 space-y-4 transition-all ${isValid
                                  ? "bg-emerald-50/40 border-emerald-300"
                                  : isExcluded
                                    ? "bg-rose-50/40 border-rose-300 opacity-75"
                                    : "bg-white border-slate-300"
                                }`}
                            >
                              {/* Header Phiếu */}
                              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                <div className="space-y-0.5">
                                  <div className="text-[15px] font-bold text-slate-800">
                                    Phiếu #{rIdx + 1}{detail ? " (ID: " + res._id.substring(0, 8) + "…)" : ""}
                                  </div>
                                  <div className="text-[15px] text-slate-500 flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    <span>
                                      {detail ? new Date(detail.submittedAt).toLocaleString("vi-VN") : rIdx === 0 ? "Nộp trước · Phiếu đối chiếu" : "Nộp sau"}
                                    </span>
                                  </div>
                                </div>

                                <span
                                  className={`px-2 py-0.5 rounded text-[15px] font-bold ${isValid
                                      ? "bg-emerald-100 text-emerald-800"
                                      : isExcluded
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-amber-100 text-amber-900"
                                    }`}
                                >
                                  {isValid
                                    ? "HỢP LỆ"
                                    : isExcluded
                                      ? "ĐÃ LOẠI"
                                      : "CHỜ THẨM TRA"}
                                </span>
                              </div>

                              {/* Chi tiết nội dung khai báo */}
                              {detail ? <div className="space-y-2 text-[15px] text-slate-700">
                                <div>
                                  <span className="font-semibold text-slate-600">
                                    Tư cách làm việc:{" "}
                                  </span>
                                  <span>{detail.part1?.capacities?.join(", ") || "—"}</span>
                                </div>

                                <div>
                                  <span className="font-semibold text-slate-600">
                                    Kinh nghiệm tài chính:{" "}
                                  </span>
                                  <span>{detail.part1?.experienceYears || "—"}</span>
                                </div>

                                {/* Đánh giá Phần III */}
                                <div className="border-t border-slate-200 pt-2 space-y-1">
                                  <div className="font-semibold text-slate-800">
                                    Phần III: Chi tiết đánh giá ({detail.part3?.length || 0} nhóm việc):
                                  </div>
                                  <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                                    {detail.part3?.map((p3: any) => (
                                      <div
                                        key={p3.workgroupId}
                                        className="bg-white p-2 rounded border border-slate-100 space-y-0.5"
                                      >
                                        <div className="font-bold text-sky-800">
                                          {p3.workgroupId} ({p3.status})
                                        </div>
                                        <div className="text-slate-600">
                                          Vai trò: {p3.roles?.join(", ")}
                                        </div>
                                        <div className="text-slate-600">
                                          Mức tự đánh giá:{" "}
                                          {p3.evaluations
                                            ?.map(
                                              (e: any) =>
                                                `${e.roleId}: Mức ${e.selfAssessedLevel}`
                                            )
                                            .join(" | ")}
                                        </div>
                                        {p3.difficulties?.length > 0 && (
                                          <div className="text-amber-800">
                                            Khó khăn: {p3.difficulties.join(", ")}
                                          </div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Phần IV */}
                                <div className="border-t border-slate-200 pt-2 space-y-1">
                                  <div>
                                    <span className="font-semibold text-slate-600">
                                      Hình thức học đã chọn:{" "}
                                    </span>
                                    <span>{detail.part4?.preferredFormats?.join(", ") || "—"}</span>
                                  </div>
                                  {detail.part4?.otherOpinions && (
                                    <div>
                                      <span className="font-semibold text-slate-600">
                                        Ý kiến khác:{" "}
                                      </span>
                                      <span className="italic">&quot;{detail.part4.otherOpinions}&quot;</span>
                                    </div>
                                  )}
                                </div>

                                {isExcluded && detail.exclusionReason && (
                                  <div className="text-[15px] text-rose-700 bg-rose-50 p-2 rounded border border-rose-200">
                                    <strong>Lý do loại trừ: </strong>
                                    {detail.exclusionReason}
                                  </div>
                                )}
                              </div> : <dl className="space-y-2.5 text-[14.5px] text-slate-700">
                                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                                  <dt className="font-semibold text-slate-800">Thời điểm &amp; Độ lệch thời gian nộp</dt>
                                  <dd className={`mt-0.5 font-medium ${res.timeGapLabel?.includes("giây") ? "text-rose-700 font-bold" : "text-slate-700"}`}>
                                    {res.timeGapLabel || (rIdx === 0 ? "Phiếu gốc dùng để đối chiếu" : "Nộp sau phiếu #1")}
                                  </dd>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                                    <dt className="font-semibold text-slate-800">Thâm niên công tác</dt>
                                    <dd className="mt-0.5">{res.experienceLabel || "—"}</dd>
                                  </div>
                                  <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                                    <dt className="font-semibold text-slate-800">Hình thức học (Phần IV)</dt>
                                    <dd className="mt-0.5">{rIdx === 0 ? "Mốc đối chiếu" : res.sameFormatsAsFirst === null ? "—" : res.sameFormatsAsFirst ? "Giống hệt phiếu #1" : "Khác với phiếu #1"}</dd>
                                  </div>
                                </div>
                                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                                  <dt className="font-semibold text-slate-800">Đối chiếu nội dung đánh giá (Phần III)</dt>
                                  <dd className={`mt-0.5 font-medium ${res.part3ComparisonLabel?.includes("100%") ? "text-amber-800 font-bold" : "text-emerald-800"}`}>
                                    {res.part3ComparisonLabel || "Cùng xã/phường, cơ quan, vị trí và trạng thái Câu 6."}
                                  </dd>
                                </div>
                              </dl>}

                              <ReviewDecisionHistory entries={res.reviewHistory ?? []} reviewed={res.reviewed} />
                              {/* Hộp Hành động thẩm tra cho phiếu này */}
                              {(canOverride || !res.reviewed) && <div className="flex items-center gap-2 pt-2 border-t border-slate-200">
                                <button
                                  type="button"
                                  disabled={isProcessing || (isValid && res.reviewed) || group.responses.length < 2}
                                  onClick={() => openDecision(res, 'VALID')}
                                  className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[15px] font-semibold shadow-sm transition-all disabled:opacity-40"
                                >
                                  {res.reviewed ? (isValid ? "Đã chốt tính" : "Sửa thành tính") : "Tính phiếu này"}
                                </button>

                                <button
                                  type="button"
                                  disabled={isProcessing || isExcluded || group.responses.length < 2}
                                  onClick={() => openDecision(res, 'EXCLUDED')}
                                  className="flex-1 py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[15px] font-semibold shadow-sm transition-all disabled:opacity-40"
                                >
                                  {isExcluded ? "Đã chốt loại" : res.reviewed ? "Sửa thành loại" : "Loại trừ phiếu"}
                                </button>
                              </div>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <dialog ref={dialog} aria-labelledby="review-decision-title" onCancel={event => { event.preventDefault(); if (!isProcessing) setTarget(null); }}
        className="m-auto w-[min(92vw,28rem)] max-w-md max-h-[90dvh] overflow-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl backdrop:bg-slate-900/55">
        {target && <form className="space-y-4" onSubmit={event => { event.preventDefault(); void confirmDecision(); }}>
          <h2 id="review-decision-title" className="text-lg font-bold">{target.override ? "Sửa quyết định đã chốt" : target.decision === "VALID" ? "Xác nhận tính phiếu" : "Loại phiếu khỏi tổng hợp"}</h2>
          <p className="text-slate-600">{target.decision === "VALID" ? "Phiếu sẽ được tính vào số phiếu hợp lệ. Ghi rõ căn cứ để đối soát." : "Phiếu được giữ trong hệ thống và ghi nhận tại B1. Số liệu B2–B6 không tính phiếu này."}</p>
          <label className="block font-semibold" htmlFor="review-reason">Lý do thẩm tra</label>
          <textarea id="review-reason" autoFocus required maxLength={500} rows={3} value={reason} onChange={event => setReason(event.target.value)}
            placeholder={target.override ? "Ghi lý do sửa quyết định" : "Nhập căn cứ đã xác minh"} className="w-full rounded-lg border border-slate-300 p-3 text-base" />
          {decisionError && <p role="alert" className="text-sm text-rose-700">{decisionError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={isProcessing} onClick={() => setTarget(null)} className="min-h-11 rounded-lg border px-4 font-semibold">Quay lại</button>
            <button type="submit" disabled={isProcessing || !reason.trim()} className="civic-btn-primary min-h-11 rounded-lg px-4 font-semibold disabled:opacity-50">{isProcessing ? "Đang xử lý…" : target.override ? "Lưu quyết định sửa" : "Chốt quyết định"}</button>
          </div>
        </form>}
      </dialog>
    </div>
  );
}
