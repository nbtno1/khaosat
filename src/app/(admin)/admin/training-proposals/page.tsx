"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useProgressiveItems } from "@/hooks/useProgressiveItems";
import { useAdminSession } from "@/components/admin/AdminSession";
import { ReadOnlyProposals } from "@/components/admin/ReadOnlyProposals";
import { ProposalBasis } from "@/components/admin/ProposalBasis";
import { formatProposalCount } from "@/lib/proposal-evidence";
import {
  GraduationCap,
  Sparkles,
  Printer,
  CheckCircle2,
  Search,
  RefreshCw,
  Save,
  MapPin,
  Trash2,
  ArrowLeft,
  ArrowRight,
  FileDown,
  Edit3,
  Eye,
  Plus,
  AlertTriangle,
  FileText,
  Calendar,
  Building2,
} from "lucide-react";

export default function TrainingProposalsPage() {
  const session = useAdminSession();
  return session.role === "LOCAL_COORDINATOR" ? <ReadOnlyProposals /> : <TrainingProposalEditor />;
}

function TrainingProposalEditor() {
  const sessionUser = useAdminSession();
  const canManage =
    sessionUser.role === "TECHNICAL_ADMIN" || sessionUser.role === "SCHOOL_VIEWER";
  const isLocal = sessionUser.role === "LOCAL_COORDINATOR";

  const [PROVINCE_OPTIONS, setProvinceOptions] = useState<Array<{ code: string; name: string }>>(
    isLocal ? [] : [{ code: "ALL", name: "Toàn hệ thống" }]
  );
  const [selectedProvince, setSelectedProvince] = useState("ALL");

  useEffect(() => {
    const c = new AbortController();
    fetch("/api/admin/catalog", { signal: c.signal })
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) {
          if (isLocal) {
            setProvinceOptions(j.data);
            if (j.data.length === 1) {
              setSelectedProvince(j.data[0].code);
            }
          } else {
            setProvinceOptions([{ code: "ALL", name: "Toàn hệ thống" }, ...j.data]);
          }
        }
      })
      .catch(() => { });
    return () => c.abort();
  }, [isLocal]);

  const [activeTab, setActiveTab] = useState<"LIST" | "DETAIL">("LIST");
  const [detailMode, setDetailMode] = useState<"VIEW" | "EDIT">("VIEW");
  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [loadError, setLoadError] = useState("");
  const content = useRef<HTMLDivElement>(null);
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");
  const [deletingProposalId, setDeletingProposalId] = useState<string | null>(null);
  const autoOpenedRef = useRef(false);

  const [currentProposal, setCurrentProposal] = useState<any>(null);
  const openedProposal = useRef<typeof currentProposal>(null);
  const unsaved = Boolean(currentProposal && (!currentProposal._id || openedProposal.current !== currentProposal));
  const guardDiscard = () => !unsaved || window.confirm("Bản đề xuất có thay đổi chưa lưu. Rời khỏi bản này?");
  const openProposal = React.useCallback((proposal: typeof currentProposal) => {
    openedProposal.current = proposal;
    setCurrentProposal(proposal);
  }, []);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const showError = (msg: string) => {
    setActionError(msg);
    setTimeout(() => setActionError(""), 5000);
  };

  const showSuccess = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(""), 4000);
  };

  const fetchProposals = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/training-proposals");
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error("Chưa tải được danh sách đề xuất.");
      const list = data.data || [];
      setProposals(list);
      setLoadError("");

      if (isLocal && list.length === 1 && !autoOpenedRef.current) {
        autoOpenedRef.current = true;
        openProposal(list[0]);
        setDetailMode("VIEW");
        setActiveTab("DETAIL");
      }
    } catch {
      setLoadError("Chưa tải được danh sách đề xuất. Hãy thử làm mới.");
    } finally {
      setLoading(false);
    }
  }, [isLocal, openProposal]);

  useEffect(() => {
    fetchProposals();
  }, [fetchProposals]);

  const handleGenerateDraft = async (provCode?: string) => {
    if (!canManage || !guardDiscard()) return;
    const code = provCode || selectedProvince;
    const provObj = PROVINCE_OPTIONS.find((p) => p.code === code);
    const provName = provObj ? provObj.name : code === "ALL" ? "Toàn hệ thống" : `Địa bàn mã ${code}`;

    try {
      setGenerating(true);
      const res = await fetch("/api/admin/training-proposals/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provinceCode: code,
          provinceName: provName,
        }),
      });
      const data = await res.json();
      if (data.success) {
        openProposal(data.data);
        setDetailMode("VIEW");
        setActiveTab("DETAIL");
        showSuccess(`Đã tổng hợp Đề xuất Đào tạo từ 6 bảng cho ${provName}. Hãy kiểm tra, chỉnh sửa (nếu cần) và bấm Lưu.`);
      } else {
        showError(data.error || "Không thể trích xuất dữ liệu từ 6 bảng.");
      }
    } catch {
      showError("Lỗi kết nối khi tự động trích xuất đề xuất từ 6 bảng.");
    } finally {
      setGenerating(false);
    }
  };

  const saveProposalInternal = async (): Promise<any | null> => {
    if (!canManage || !currentProposal) return null;
    try {
      setSaving(true);
      const isExisting = Boolean(currentProposal._id);
      const url = isExisting
        ? `/api/admin/training-proposals/${currentProposal._id}`
        : "/api/admin/training-proposals";
      const method = isExisting ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentProposal),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showError(data.error || "Không thể lưu đề xuất.");
        return null;
      }

      openProposal(data.data);
      fetchProposals();
      return data.data;
    } catch {
      showError("Lỗi kết nối máy chủ khi lưu đề xuất.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProposal = async () => {
    const saved = await saveProposalInternal();
    if (saved) {
      showSuccess("Đã lưu bản nháp. Đơn vị sẽ xem và tải sau khi duyệt.");
      setDetailMode("VIEW");
    }
  };

  const approved = Boolean(currentProposal?.item12_approval?.approvedAt && currentProposal?.item12_approval?.approvedByName &&
    ["APPROVED", "PUBLISHED"].includes(currentProposal.status));
  const handleApprove = async () => {
    if (!currentProposal?._id || !canManage || approved) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/admin/training-proposals/${currentProposal._id}/approve`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updatedAt: currentProposal.updatedAt }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || "Chưa duyệt được đề xuất.");
      openProposal(result.data);
      await fetchProposals();
      showSuccess("Đã duyệt. Đơn vị trong địa bàn có thể xem và tải Word.");
    } catch (error) {
      showError(error instanceof Error ? error.message : "Chưa duyệt được đề xuất.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadWord = async () => {
    if (!currentProposal) return;
    let targetId = currentProposal._id;
    if (!targetId && canManage) {
      const saved = await saveProposalInternal();
      if (!saved?._id) return;
      targetId = saved._id;
    }
    if (!targetId) return;
    window.location.href = `/api/admin/training-proposals/${targetId}/docx`;
  };

  const confirmDeleteProposal = async () => {
    if (!canManage || !deletingProposalId) return;
    try {
      const res = await fetch(`/api/admin/training-proposals/${deletingProposalId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.success) {
        if (currentProposal?._id === deletingProposalId) {
          setCurrentProposal(null);
          setActiveTab("LIST");
        }
        setDeletingProposalId(null);
        showSuccess("Đã xóa bản đề xuất đào tạo.");
        fetchProposals();
      } else {
        showError(data.error || "Không thể xóa đề xuất.");
      }
    } catch {
      showError("Lỗi kết nối khi xóa đề xuất.");
    }
  };

  const updateTopicField = (index: number, field: string, value: string | number) => {
    if (!currentProposal) return;
    const topics = [...(currentProposal.item3_proposedTopics || [])];
    topics[index] = { ...topics[index], [field]: value };
    setCurrentProposal({ ...currentProposal, item3_proposedTopics: topics });
  };

  const addTopicRow = () => {
    if (!currentProposal) return;
    const topics = [...(currentProposal.item3_proposedTopics || [])];
    topics.push({
      workgroupId: 1,
      workgroupTitle: "Quản lý thu, chi ngân sách cấp xã",
      topicId: `CUSTOM_${Date.now()}`,
      topicTitle: "Chuyên đề bồi dưỡng bổ sung",
      targetAudience: "Công chức Tài chính - Kế toán, Lãnh đạo UBND cấp xã",
      reason: "Bổ sung theo nhu cầu thực tế địa phương",
      gapSummary: "Theo đánh giá thực tế",
      suggestedDuration: "02 ngày",
    });
    setCurrentProposal({ ...currentProposal, item3_proposedTopics: topics });
  };

  const removeTopicRow = (index: number) => {
    if (!currentProposal) return;
    const topics = [...(currentProposal.item3_proposedTopics || [])];
    topics.splice(index, 1);
    setCurrentProposal({ ...currentProposal, item3_proposedTopics: topics });
  };

  const updateFormatLine = (index: number, value: string) => {
    if (!currentProposal) return;
    const formats = [...(currentProposal.item6_suggestedFormats || [])];
    formats[index] = value;
    setCurrentProposal({ ...currentProposal, item6_suggestedFormats: formats });
  };

  const addFormatLine = () => {
    if (!currentProposal) return;
    const formats = [...(currentProposal.item6_suggestedFormats || []), "Tổ chức bồi dưỡng trực tiếp kết hợp thực hành"];
    setCurrentProposal({ ...currentProposal, item6_suggestedFormats: formats });
  };

  const removeFormatLine = (index: number) => {
    if (!currentProposal) return;
    const formats = [...(currentProposal.item6_suggestedFormats || [])];
    formats.splice(index, 1);
    setCurrentProposal({ ...currentProposal, item6_suggestedFormats: formats });
  };

  const normalizedSearch = search.trim().toLocaleLowerCase("vi-VN");
  const filtered = proposals.filter(
    (item) =>
      (selectedProvince === "ALL" || item.provinceCode === selectedProvince) &&
      [item.title, item.provinceName, item.campaignCode]
        .join(" ")
        .toLocaleLowerCase("vi-VN")
        .includes(normalizedSearch)
  );
  const { visibleItems } = useProgressiveItems(filtered, {
    initialCount: 10,
    step: 16,
    interval: 16,
    resetKey: selectedProvince + search,
  });

  useEffect(() => {
    content.current?.scrollTo({ top: 0 });
  }, [activeTab, currentProposal?._id, detailMode]);

  const handlePrint = () => {
    if (detailMode !== "VIEW") {
      setDetailMode("VIEW");
      setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  };

  const localProvinceLabel =
    PROVINCE_OPTIONS.length === 1
      ? PROVINCE_OPTIONS[0].name
      : PROVINCE_OPTIONS.length > 1
        ? `${PROVINCE_OPTIONS.length} địa bàn được gán`
        : sessionUser.organization;

  const proposalDateObj = currentProposal?.proposalDate
    ? new Date(currentProposal.proposalDate)
    : new Date();
  const proposedTopics = currentProposal?.item3_proposedTopics || [];

  return (
    <div className="flex flex-col h-full overflow-hidden bg-slate-50">
      {/* 1. HEADER */}
      <div className="shrink-0 bg-white border-b border-slate-200/80 px-6 py-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-blue-600" />
              {canManage
                ? "Đề xuất Chương trình Đào tạo"
                : `Đề xuất Chương trình Đào tạo · ${localProvinceLabel}`}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => fetchProposals()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[14.5px] font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-600" : ""}`} />
              Làm mới
            </button>

            {canManage && (
              <button
                type="button"
                onClick={() => handleGenerateDraft()}
                disabled={generating}
                className="inline-flex items-center gap-2 px-4 py-2 text-[14.5px] font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                <Sparkles className={`w-4 h-4 ${generating ? "animate-spin" : ""}`} />
                {generating ? "Đang tổng hợp 6 bảng..." : "Tạo đề xuất từ 6 bảng"}
              </button>
            )}
          </div>
        </div>

        {(loadError || actionError) && (
          <div
            role="alert"
            className="mt-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 flex items-center gap-2 text-[14.5px]"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{actionError || loadError}</span>
          </div>
        )}

        {actionSuccess && (
          <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-[14.5px] text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* Navigation Tabs & List Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mt-3.5">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setActiveTab("LIST")}
              className={`px-3 py-1.5 text-[14.5px] font-semibold rounded-md transition-all cursor-pointer ${activeTab === "LIST"
                ? "bg-white text-blue-600 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
                }`}
            >
              Danh sách Đề xuất ({filtered.length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (!currentProposal && canManage) handleGenerateDraft();
                else if (currentProposal) setActiveTab("DETAIL");
              }}
              disabled={!canManage && !currentProposal}
              className={`px-3 py-1.5 text-[14.5px] font-semibold rounded-md transition-all flex items-center gap-1.5 ${!canManage && !currentProposal
                ? "text-slate-400 cursor-not-allowed"
                : activeTab === "DETAIL"
                  ? "bg-white text-blue-600 shadow-2xs cursor-pointer"
                  : "text-slate-600 hover:text-slate-900 cursor-pointer"
                }`}
            >
              <span>
                {currentProposal
                  ? `Chi tiết · ${currentProposal.provinceName}`
                  : "Chi tiết Đề xuất"}
              </span>
              {currentProposal && !currentProposal._id && (
                <span className="px-1.5 py-0.5 text-[11px] font-bold rounded bg-amber-100 text-amber-800">
                  Chưa lưu
                </span>
              )}
            </button>
          </div>

          {/* Bộ lọc chỉ hiển thị ở Tab Danh sách để tránh nhầm lẫn với Chi tiết đang mở */}
          {activeTab === "LIST" && (
            <div className="flex flex-wrap items-center gap-2">
              {(!isLocal || proposals.length > 1) && (
                <label className="relative min-w-0 flex-1 sm:w-52">
                  <Search
                    className="absolute left-2.5 top-2.5 size-4 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    aria-label="Tìm đề xuất"
                    placeholder="Tìm theo tên hoặc địa bàn..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full min-h-9 rounded-lg border border-slate-300 bg-white pl-8 pr-2 text-[14.5px]"
                  />
                </label>
              )}

              {isLocal && PROVINCE_OPTIONS.length <= 1 ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[14px] font-semibold text-[#12457a]">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>Địa bàn: {localProvinceLabel}</span>
                </span>
              ) : (
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    aria-label="Chọn địa bàn"
                    value={selectedProvince}
                    onChange={(e) => setSelectedProvince(e.target.value)}
                    className="text-[14.5px] bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer font-medium text-slate-700"
                  >
                    {isLocal && PROVINCE_OPTIONS.length > 1 && (
                      <option value="ALL">Tất cả địa bàn được gán</option>
                    )}
                    {PROVINCE_OPTIONS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. MAIN CONTENT */}
      <div ref={content} className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 print:overflow-visible print:p-0">
        {activeTab === "LIST" ? (
          isLocal && !loading && proposals.length === 0 ? (
            <div className="max-w-2xl mx-auto my-6 bg-white border border-slate-200/90 rounded-2xl p-8 text-center shadow-xs space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-blue-600 mx-auto flex items-center justify-center">
                <FileText className="w-7 h-7" />
              </div>
              <div className="space-y-2">
                <h2 className="text-[18px] font-bold text-slate-800">
                  Chưa có Đề xuất Đào tạo cho {localProvinceLabel}
                </h2>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Đề xuất chương trình bồi dưỡng sẽ hiển thị tại đây ngay sau khi Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán tổng hợp từ số liệu khảo sát 6 bảng (B1–B6) của địa phương.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[14.5px] transition-colors"
                >
                  <span>Xem tiến độ địa bàn</span>
                </Link>
                <Link
                  href="/admin/analytics"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[14.5px] transition-colors"
                >
                  <span>Xem phân tích B1–B6</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-2xs overflow-x-auto">
              <table className="w-full min-w-[680px] text-left border-collapse text-[14.5px]">
                <thead className="bg-slate-50/90 border-b border-slate-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-3 px-4 font-semibold text-slate-600">
                      Địa bàn &amp; Tiêu đề Đề xuất
                    </th>
                    <th className="py-3 px-4 font-semibold text-slate-600">Căn cứ số liệu</th>
                    <th className="py-3 px-4 font-semibold text-slate-600">Chuyên đề đề xuất</th>
                    <th className="py-3 px-4 font-semibold text-slate-600">Đơn vị lập / Cập nhật</th>
                    <th className="py-3 px-4 font-semibold text-slate-600 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading && proposals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                        Đang tải danh sách đề xuất đào tạo...
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-slate-400">
                        {proposals.length
                          ? "Không có đề xuất phù hợp với bộ lọc."
                          : canManage
                            ? 'Chưa có đề xuất nào. Chọn địa bàn và bấm "Tạo đề xuất từ 6 bảng" để bắt đầu.'
                            : "Chưa có đề xuất đào tạo cho địa bàn này."}
                      </td>
                    </tr>
                  ) : (
                    visibleItems.map((item) => (
                      <tr
                        key={item._id}
                        onClick={() => {
                          if (!guardDiscard()) return;
                          openProposal(item);
                          setDetailMode("VIEW");
                          setActiveTab("DETAIL");
                        }}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 text-[15px]">{item.title}</div>
                          <div className="text-[13.5px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span className="font-semibold text-blue-600">{item.provinceName}</span>
                            <span>•</span>
                            <span>{item.campaignCode || "Chưa ghi nhận mã đợt"}</span>
                            <span>•</span>
                            <span>Bộ phiếu v{item.schemaVersion || "3.3"}</span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                          <div>
                            <strong>{formatProposalCount(item.item2_dataBasis?.validCount)}</strong> phiếu hợp lệ /{" "}
                            <strong>{formatProposalCount(item.item2_dataBasis?.totalCommunes)}</strong> xã
                          </div>
                          <div className="text-[13px] text-slate-400 mt-0.5">
                            {formatProposalCount(item.item2_dataBasis?.outOfScopeCount)} ngoài phạm vi
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-semibold bg-blue-50 text-blue-700 border border-blue-200 text-[13.5px]">
                            {item.item3_proposedTopics?.length || 0} chuyên đề
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 text-[13.5px]">
                          <div className="font-medium text-slate-700">
                            {item.item12_approval?.createdByName || "Trường ĐT&BD NVKT"}
                          </div>
                          <div className="text-slate-400">
                            {new Date(item.updatedAt || item.proposalDate).toLocaleDateString("vi-VN")}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!guardDiscard()) return;
                                openProposal(item);
                                setDetailMode("VIEW");
                                setActiveTab("DETAIL");
                              }}
                              className="px-2.5 py-1 text-[14px] font-semibold text-blue-600 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                            >
                              Xem đề xuất
                            </button>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (!guardDiscard()) return;
                                    openProposal(item);
                                    setDetailMode("EDIT");
                                    setActiveTab("DETAIL");
                                  }}
                                  className="px-2.5 py-1 text-[14px] font-semibold text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                                >
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeletingProposalId(item._id);
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                                  title="Xóa đề xuất"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )
        ) : (
          /* TAB 2: XEM & CHỈNH SỬA ĐỀ XUẤT ĐÀO TẠO */
          <div className="max-w-5xl mx-auto space-y-4">
            {/* Thanh tác vụ gọn 1 hàng */}
            <div className="bg-white border border-slate-200/90 rounded-xl px-4 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 sticky top-0 z-20 print:hidden">
              <div className="flex items-center gap-2 flex-wrap">
                {(!isLocal || proposals.length > 1) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("LIST")}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13.5px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Danh sách</span>
                  </button>
                )}

                {canManage && currentProposal && (!approved || detailMode === "EDIT") && (
                  <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setDetailMode("VIEW")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[13.5px] font-semibold cursor-pointer ${detailMode === "VIEW"
                        ? "bg-white text-[#12457a] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Xem đề xuất</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailMode("EDIT")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[13.5px] font-semibold cursor-pointer ${detailMode === "EDIT"
                        ? "bg-white text-[#12457a] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Chỉnh sửa</span>
                    </button>
                  </div>
                )}

                {unsaved && (
                  <span className="px-2.5 py-0.5 rounded-full text-[12.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    Có thay đổi chưa lưu
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {currentProposal && (
                  <>
                    <button
                      type="button"
                      onClick={handleDownloadWord}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[14px] font-semibold text-[#12457a] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 shadow-2xs cursor-pointer"
                      title="Tải file Microsoft Word (.docx) để chỉnh sửa hoặc trình kế hoạch"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{approved ? "Tải Word" : "Tải bản nháp Word"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrint}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[14px] font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 shadow-2xs cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>In / PDF</span>
                    </button>
                  </>
                )}

                {canManage && currentProposal?._id && detailMode === "VIEW" && <>
                  <span className="text-sm font-medium">{approved ? "Đã duyệt" : "Bản nháp"}</span>
                  {!approved && <button type="button" disabled={saving} onClick={handleApprove}
                    className="rounded-lg bg-[#12457a] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Duyệt đề xuất</button>}
                </>}
                {canManage && currentProposal && (
                  <button
                    type="button"
                    onClick={handleSaveProposal}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-[14px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 rounded-lg shadow-2xs cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? "Đang lưu..." : "Lưu bản nháp"}</span>
                  </button>
                )}
              </div>
            </div>

            {!currentProposal ? (
              <div className="p-12 text-center text-slate-400 bg-white border border-slate-200 rounded-xl">
                {canManage
                  ? 'Chọn một địa bàn trên danh sách và bấm "Tạo đề xuất từ 6 bảng" để khởi tạo.'
                  : "Chọn một đề xuất trong Danh sách để xem chi tiết."}
              </div>
            ) : detailMode === "VIEW" || !canManage ? (
              /* CHẾ ĐỘ XEM DẠNG CÔNG VĂN ĐỀ XUẤT HÀNH CHÍNH (KHÔNG KÝ SỐ - CHỈ SỬA / TẢI VỀ / IN) */
              <div className="max-w-4xl mx-auto bg-white border border-slate-300/90 rounded-xl shadow-sm p-6 sm:p-10 text-slate-900 space-y-5 print:border-none print:shadow-none print:p-0">
                {/* Quốc hiệu & Cơ quan ban hành */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 pb-4 text-center">
                  <div className="leading-relaxed">
                    <div className="text-[13.5px] font-semibold uppercase text-slate-700">
                      KIỂM TOÁN NHÀ NƯỚC
                    </div>
                    <div className="text-[14px] font-bold uppercase text-[#0e2d52] underline underline-offset-4 decoration-slate-400">
                      TRƯỜNG ĐÀO TẠO VÀ BỒI DƯỠNG
                      <br />
                      NGHIỆP VỤ KIỂM TOÁN
                    </div>
                    <div className="text-[13.5px] text-slate-600 mt-1.5">
                      Số: ..... /ĐX-ĐTBD
                    </div>
                  </div>

                  <div className="leading-relaxed">
                    <div className="text-[13.5px] font-bold uppercase text-slate-800">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </div>
                    <div className="text-[14px] font-bold text-slate-800 underline underline-offset-4 decoration-slate-500">
                      Độc lập - Tự do - Hạnh phúc
                    </div>
                    <div className="text-[13.5px] italic text-slate-600 mt-1.5">
                      Hà Nội, ngày {proposalDateObj.getDate()} tháng {proposalDateObj.getMonth() + 1} năm {proposalDateObj.getFullYear()}
                    </div>
                  </div>
                </div>

                {/* Tiêu đề & Kính gửi */}
                <div className="text-center space-y-1.5 pt-1">
                  <h2 className="text-[18px] sm:text-[19px] font-bold uppercase tracking-tight text-slate-900">
                    ĐỀ XUẤT CHƯƠNG TRÌNH ĐÀO TẠO, BỒI DƯỠNG NGHIỆP VỤ
                  </h2>
                  <p className="text-[14.5px] font-semibold text-[#12457a]">
                    V/v: {currentProposal.title}
                  </p>
                  <p className="text-[13.5px] text-slate-500">
                    (Đợt khảo sát: {currentProposal.campaignCode || "Chưa ghi nhận mã đợt"} · Bộ phiếu v{currentProposal.schemaVersion || "3.3"} · Địa bàn: {currentProposal.provinceName})
                  </p>
                </div>

                <div className="text-[14.5px] leading-relaxed pl-4 sm:pl-10">
                  <strong>Kính gửi:</strong>{" "}
                  <span>
                    Lãnh đạo Kiểm toán nhà nước; Ủy ban nhân dân / Sở Tài chính {currentProposal.provinceName} và các cơ quan, đơn vị phối hợp.
                  </span>
                </div>

                {/* Nội dung công văn */}
                <div className="space-y-4 text-[14.5px] leading-relaxed text-slate-800">
                  <ProposalBasis currentProposal={currentProposal} />

                  {/* I */}
                  <section className="space-y-2">
                    <h3 className="text-[15.5px] font-bold text-slate-900">
                      I. Căn cứ số liệu và Nhận định thực trạng năng lực
                    </h3>
                    <p>
                      <strong>1. Khoảng thiếu hụt năng lực (Bảng B3): </strong>
                      {currentProposal.item5_capacityGapAnalysis}
                    </p>
                    <p>
                      <strong>2. Căn cứ ưu tiên lựa chọn chuyên đề (Bảng B4): </strong>
                      {currentProposal.item4_selectionReasons}
                    </p>
                  </section>

                  {/* II */}
                  <section className="space-y-2.5">
                    <h3 className="text-[15.5px] font-bold text-slate-900">
                      II. Danh mục chuyên đề và Phương thức tổ chức bồi dưỡng đề xuất
                    </h3>

                    <div className="overflow-x-auto border border-slate-300 rounded-lg">
                      <table className="w-full border-collapse text-[13.5px] text-left">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                            <th className="py-2 px-2.5 text-center border-r border-slate-300 w-10">TT</th>
                            <th className="py-2 px-2.5 border-r border-slate-300 w-44">Nhóm nghiệp vụ</th>
                            <th className="py-2 px-2.5 border-r border-slate-300">Tên chuyên đề đề xuất</th>
                            <th className="py-2 px-2.5 border-r border-slate-300 w-56">Đối tượng &amp; Căn cứ</th>
                            <th className="py-2 px-2.5 text-center w-28">Thời lượng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {proposedTopics.map((top: any, idx: number) => (
                            <tr key={idx}>
                              <td className="py-2 px-2.5 text-center font-semibold border-r border-slate-200">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-2.5 border-r border-slate-200">
                                <span className="font-semibold text-[#12457a]">
                                  N{String(top.workgroupId || idx + 1).padStart(2, "0")}
                                </span>
                                <div className="text-[13px] text-slate-600">{top.workgroupTitle}</div>
                              </td>
                              <td className="py-2 px-2.5 font-semibold text-slate-900 border-r border-slate-200">
                                {top.topicTitle}
                              </td>
                              <td className="py-2 px-2.5 border-r border-slate-200">
                                <div>{top.targetAudience}</div>
                                {top.reason && (
                                  <div className="text-[12.5px] text-slate-500 mt-0.5">{top.reason}</div>
                                )}
                              </td>
                              <td className="py-2 px-2.5 text-center font-medium">
                                {top.suggestedDuration}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div>
                        <strong>1. Hình thức tổ chức ưu tiên (Bảng B6):</strong>
                        <ul className="list-disc pl-6 mt-0.5 space-y-0.5">
                          {(currentProposal.item6_suggestedFormats || []).map((f: string, i: number) => (
                            <li key={i}>{f}</li>
                          ))}
                        </ul>
                      </div>
                      <p>
                        <strong>2. Thời gian và thời lượng dự kiến: </strong>
                        {currentProposal.item7_timingAndDuration}
                      </p>
                      <p>
                        <strong>3. Phương án cho nhóm “Chưa có dịp thực hiện”: </strong>
                        {currentProposal.item8_noChanceModule}
                      </p>
                      <p>
                        <strong>4. Phương án xử lý nhóm đối tượng nhỏ (&lt; 05 người): </strong>
                        {currentProposal.item9_smallGroupStrategy}
                      </p>
                    </div>
                  </section>

                  {/* III */}
                  <section className="space-y-2">
                    <h3 className="text-[15.5px] font-bold text-slate-900">
                      III. Kiến nghị phối hợp ngoài đào tạo &amp; Lưu ý sử dụng số liệu
                    </h3>
                    <p className="whitespace-pre-line">
                      <strong>1. Kiến nghị hoàn thiện điều kiện thực thi công vụ (Bảng B5): </strong>
                      {currentProposal.item10_institutionalRecommendations}
                    </p>
                    <p className="text-[13.5px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                      <strong>2. Lưu ý sử dụng dữ liệu khảo sát: </strong>
                      {currentProposal.item11_legalDisclaimer}
                    </p>
                  </section>
                </div>

                {/* Phần kết công văn (thuần văn bản hành chính, không có khung ký số) */}
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-[13.5px]">
                  <div>
                    <div className="font-bold italic text-slate-800">Nơi nhận:</div>
                    <ul className="text-slate-600 mt-1 space-y-0.5">
                      <li>- Như trên;</li>
                      <li>- {currentProposal.provinceName} (để phối hợp);</li>
                      <li>- Lưu: VT, ĐTBD.</li>
                    </ul>
                  </div>
                  <div className="text-center">
                    <div className="font-bold uppercase text-slate-900">
                      ĐƠN VỊ LẬP ĐỀ XUẤT
                    </div>
                    <div className="text-[13px] text-slate-600 mt-0.5">
                      {currentProposal.item12_approval?.createdByName ||
                        "Trường Đào tạo và Bồi dưỡng nghiệp vụ kiểm toán"}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* CHẾ ĐỘ CHỈNH SỬA ĐẦY ĐỦ NỘI DUNG & BẢNG CHUYÊN ĐỀ */
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6 text-[14.5px]">
                <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-800 text-[17px]">
                      Chỉnh sửa Đề xuất Đào tạo ({currentProposal.provinceName})
                    </h3>
                    <p className="text-[14px] text-slate-500">
                      Điều chỉnh tiêu đề, bảng chuyên đề, hình thức tổ chức hoặc nội dung các mục, sau đó bấm <strong>Lưu đề xuất</strong>.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Tiêu đề Đề xuất
                  </label>
                  <input
                    type="text"
                    value={currentProposal.title || ""}
                    onChange={(e) =>
                      setCurrentProposal({ ...currentProposal, title: e.target.value })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Phần I.1 — Nhận định khoảng thiếu hụt năng lực (Bảng B3)
                    </label>
                    <textarea
                      rows={3}
                      value={currentProposal.item5_capacityGapAnalysis || ""}
                      onChange={(e) =>
                        setCurrentProposal({
                          ...currentProposal,
                          item5_capacityGapAnalysis: e.target.value,
                        })
                      }
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Phần I.2 — Căn cứ ưu tiên lựa chọn chuyên đề (Bảng B4)
                    </label>
                    <textarea
                      rows={3}
                      value={currentProposal.item4_selectionReasons || ""}
                      onChange={(e) =>
                        setCurrentProposal({
                          ...currentProposal,
                          item4_selectionReasons: e.target.value,
                        })
                      }
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                {/* Chỉnh sửa trực tiếp danh sách Chuyên đề đề xuất */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800">
                      Phần II — Danh mục Chuyên đề Bồi dưỡng Đề xuất ({proposedTopics.length})
                    </label>
                    <button
                      type="button"
                      onClick={addTopicRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[13px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm chuyên đề</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {proposedTopics.map((top: any, idx: number) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold text-[#12457a]">
                            Chuyên đề #{idx + 1} (Nhóm N{String(top.workgroupId || idx + 1).padStart(2, "0")})
                          </span>
                          <button
                            type="button"
                            onClick={() => removeTopicRow(idx)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-[12.5px] font-semibold text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa dòng</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          <div className="md:col-span-2">
                            <label className="block text-[12.5px] font-semibold text-slate-600 mb-0.5">
                              Tên chuyên đề
                            </label>
                            <input
                              type="text"
                              value={top.topicTitle || ""}
                              onChange={(e) => updateTopicField(idx, "topicTitle", e.target.value)}
                              className="w-full p-2 bg-white border border-slate-300 rounded-lg text-[14px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[12.5px] font-semibold text-slate-600 mb-0.5">
                              Thời lượng
                            </label>
                            <input
                              type="text"
                              value={top.suggestedDuration || ""}
                              onChange={(e) =>
                                updateTopicField(idx, "suggestedDuration", e.target.value)
                              }
                              className="w-full p-2 bg-white border border-slate-300 rounded-lg text-[14px]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[12.5px] font-semibold text-slate-600 mb-0.5">
                              Đối tượng tham dự
                            </label>
                            <input
                              type="text"
                              value={top.targetAudience || ""}
                              onChange={(e) =>
                                updateTopicField(idx, "targetAudience", e.target.value)
                              }
                              className="w-full p-2 bg-white border border-slate-300 rounded-lg text-[14px]"
                            />
                          </div>
                          <div>
                            <label className="block text-[12.5px] font-semibold text-slate-600 mb-0.5">
                              Căn cứ / Lý do đề xuất
                            </label>
                            <input
                              type="text"
                              value={top.reason || ""}
                              onChange={(e) => updateTopicField(idx, "reason", e.target.value)}
                              className="w-full p-2 bg-white border border-slate-300 rounded-lg text-[14px]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chỉnh sửa Hình thức tổ chức ưu tiên */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800">
                      Hình thức tổ chức ưu tiên (Bảng B6)
                    </label>
                    <button
                      type="button"
                      onClick={addFormatLine}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[13px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm hình thức</span>
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(currentProposal.item6_suggestedFormats || []).map(
                      (fmt: string, idx: number) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={fmt}
                            onChange={(e) => updateFormatLine(idx, e.target.value)}
                            className="flex-1 p-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => removeFormatLine(idx)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                            title="Xóa hình thức"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Thời gian &amp; Thời lượng dự kiến tổ chức
                  </label>
                  <input
                    type="text"
                    value={currentProposal.item7_timingAndDuration || ""}
                    onChange={(e) =>
                      setCurrentProposal({
                        ...currentProposal,
                        item7_timingAndDuration: e.target.value,
                      })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Phương án cho nhóm “Chưa có dịp thực hiện”
                    </label>
                    <textarea
                      rows={3}
                      value={currentProposal.item8_noChanceModule || ""}
                      onChange={(e) =>
                        setCurrentProposal({
                          ...currentProposal,
                          item8_noChanceModule: e.target.value,
                        })
                      }
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-800 mb-1">
                      Phương án xử lý nhóm nhỏ (&lt; 05 người)
                    </label>
                    <textarea
                      rows={3}
                      value={currentProposal.item9_smallGroupStrategy || ""}
                      onChange={(e) =>
                        setCurrentProposal({
                          ...currentProposal,
                          item9_smallGroupStrategy: e.target.value,
                        })
                      }
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Phần III.1 — Kiến nghị hoàn thiện điều kiện thực thi ngoài đào tạo (Bảng B5)
                  </label>
                  <textarea
                    rows={3}
                    value={currentProposal.item10_institutionalRecommendations || ""}
                    onChange={(e) =>
                      setCurrentProposal({
                        ...currentProposal,
                        item10_institutionalRecommendations: e.target.value,
                      })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-800 mb-1">
                    Phần III.2 — Lưu ý giới hạn sử dụng dữ liệu khảo sát
                  </label>
                  <textarea
                    rows={2}
                    value={currentProposal.item11_legalDisclaimer || ""}
                    onChange={(e) =>
                      setCurrentProposal({
                        ...currentProposal,
                        item11_legalDisclaimer: e.target.value,
                      })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL XÁC NHẬN XÓA ĐỀ XUẤT */}
      {deletingProposalId && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-5 border border-slate-200 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-800 text-[16px]">Xác nhận xóa đề xuất</h3>
            <p className="text-[14.5px] text-slate-600">
              Bạn có chắc chắn muốn xóa bản đề xuất đào tạo này khỏi hệ thống?
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProposalId(null)}
                className="px-3.5 py-1.5 text-[14.5px] text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={confirmDeleteProposal}
                className="px-4 py-1.5 text-[14.5px] font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
