"use client";

import React, { useState, useEffect } from "react";
import {useAdminSession} from "@/components/admin/AdminSession";
import {ReadOnlyGuide} from "@/components/admin/ReadOnlyGuide";
import {
  BookOpen,
  Printer,
  Search,
  Smartphone,
  ShieldCheck,
  Users,
  QrCode,
  FileCheck2,
  Layers,
  FileSpreadsheet,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  EyeOff,
  HelpCircle,
  Server,
  Lock,
  Sparkles,
  Edit3,
  Save,
  RefreshCw,
  ExternalLink,
  Code,
  Check,
} from "lucide-react";
import { DynamicGuideData, SoftwareModuleGuide } from "@/services/system-guide.service";

export default function UserGuidePage(){const user=useAdminSession();return user.role==="TECHNICAL_ADMIN"?<TechnicalUserGuide/>:<ReadOnlyGuide/>;}
function TechnicalUserGuide() {
  const [guideData, setGuideData] = useState<DynamicGuideData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeAudience, setActiveAudience] = useState<"ADMIN_OPERATOR" | "SURVEY_RESPONDENT">("ADMIN_OPERATOR");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSection, setExpandedSection] = useState<string | null>("sec_modules");
  const [selectedModuleId, setSelectedModuleId] = useState<string>("public_survey");
  
  // Note editing state for admins
  const [editingSectionKey, setEditingSectionKey] = useState<string | null>(null);
  const [editNoteText, setEditNoteText] = useState<string>("");
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  const fetchGuideData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/public/guide");
      const json = await res.json();
      if (json.success && json.data) {
        setGuideData(json.data);
      }
    } catch (err) {
      console.error("Lỗi tải hướng dẫn động:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGuideData();
  }, []);

  const toggleSection = (id: string) => {
    setExpandedSection(expandedSection === id ? null : id);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleStartEdit = (key: string, currentText: string) => {
    setEditingSectionKey(key);
    setEditNoteText(currentText || "");
    setSaveSuccessMsg(null);
  };

  const handleSaveNote = async (key: string) => {
    setIsSavingNote(true);
    try {
      const res = await fetch(`/api/admin/guide/sections/${key}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: editNoteText }),
      });
      const data = await res.json();
      if (data.success) {
        setSaveSuccessMsg("Đã lưu ghi chú thành công!");
        setEditingSectionKey(null);
        fetchGuideData();
        setTimeout(() => setSaveSuccessMsg(null), 3000);
      } else {
        alert(data.error || "Không thể lưu ghi chú");
      }
    } catch {
      alert("Lỗi kết nối khi lưu ghi chú");
    } finally {
      setIsSavingNote(false);
    }
  };

  const filteredModules = (guideData?.modules || []).filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.route.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col p-4 sm:p-5 max-w-7xl w-full mx-auto overflow-hidden gap-3">
      {/* Page Header (Cố định) */}
      <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-bold text-[#0e1c2e] tracking-[-0.03em] leading-snug">
            Hướng dẫn Sử dụng & Vận hành Phần mềm
          </h1>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={fetchGuideData}
            disabled={isLoading}
            className="p-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 shadow-2xs transition-all cursor-pointer"
            title="Đồng bộ hóa dữ liệu hướng dẫn mới nhất từ hệ thống"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-sky-600" : ""}`} />
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-[15px] shadow-2xs transition-all cursor-pointer"
            title="In cẩm nang hoặc lưu dưới dạng file PDF"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>In / Lưu PDF</span>
          </button>
        </div>
      </div>

      {/* Dynamic Status Meta Banner (Cố định) */}
      {guideData && (
        <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 civic-panel civic-top-accent rounded-[14px] overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
          <div className="px-4 py-3.5 bg-gradient-to-b from-[#f6f9fe] to-white">
            <div className="text-[13.5px] font-semibold text-[#12457a]">Bộ tiêu chuẩn</div>
            <div className="text-[17px] font-bold text-[#0e1c2e] mt-0.5">
              Phiên bản {guideData.schemaMeta.version}
            </div>
            <div className="text-[13.5px] text-slate-500 mt-0.5 truncate">
              {guideData.schemaMeta.totalWorkgroups} nhóm việc · {guideData.schemaMeta.totalRoles} vai trò
            </div>
          </div>

          <div className="px-4 py-3.5 bg-gradient-to-b from-[#f6f9fe] to-white">
            <div className="text-[13.5px] font-semibold text-[#12457a]">Đợt khảo sát</div>
            <div className="text-[17px] font-bold text-[#0e1c2e] mt-0.5 truncate">
              {guideData.campaignMeta.code}
            </div>
            <div className="text-[13.5px] text-slate-500 mt-0.5">
              {guideData.campaignMeta.participatingProvincesCount} tỉnh, thành · 3.321 xã, phường
            </div>
          </div>

          <div className="px-4 py-3.5 bg-gradient-to-b from-[#f3fbf6] to-white">
            <div className="text-[13.5px] font-semibold text-[#12633c]">Phân hệ chức năng</div>
            <div className="text-[17px] font-bold text-[#12633c] mt-0.5">
              {guideData.modules.length} Modules
            </div>
            <div className="text-[13.5px] text-slate-500 mt-0.5">Đang trực tuyến 100%</div>
          </div>

          <div className="px-4 py-3.5 bg-gradient-to-b from-[#f8fafc] to-white">
            <div className="text-[13.5px] font-semibold text-slate-600">Trạng thái đồng bộ</div>
            <div className="text-[17px] font-bold text-[#0f3d6e] mt-0.5">Thời gian thực</div>
            <div className="text-[13.5px] text-slate-500 mt-0.5">
              {new Date(guideData.lastGeneratedAt).toLocaleTimeString("vi-VN")}
            </div>
          </div>
        </div>
      )}

      {saveSuccessMsg && (
        <div className="shrink-0 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2 text-[15px] font-bold animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Role / Audience Switcher (Cố định) */}
      <div className="shrink-0 bg-white p-2 rounded-xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveAudience("ADMIN_OPERATOR")}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[15px] font-bold transition-all cursor-pointer ${
              activeAudience === "ADMIN_OPERATOR"
                ? "bg-sky-700 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Phân hệ Quản trị & Chức năng (Admin)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveAudience("SURVEY_RESPONDENT")}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[15px] font-bold transition-all cursor-pointer ${
              activeAudience === "SURVEY_RESPONDENT"
                ? "bg-sky-700 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Hướng dẫn Điền Phiếu (Cấp Xã)</span>
          </button>
        </div>

        {/* Quick Search in Manual */}
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm kiếm module hoặc chức năng..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 min-h-[42px] py-2 rounded-[10px] border-[1.5px] border-slate-300 text-[15px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
          />
        </div>
      </div>

      {/* Guide Content Area - CUỘN ĐỘC LẬP NỘI BỘ */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1">

      {/* ========================================================================= */}
      {/* SECTION 1: PHÂN HỆ QUẢN TRỊ & THAO TÁC CHỨC NĂNG (BỐ CỤC TỔNG QUAN 2 CỘT) */}
      {/* ========================================================================= */}
      {activeAudience === "ADMIN_OPERATOR" && guideData && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Cột trái: Mục lục tổng quan các phân hệ & Cấu trúc bộ phiếu */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-800 text-[14.5px]">
                Danh mục Hướng dẫn ({filteredModules.length + 1})
              </span>
              <span className="text-[12px] font-semibold text-slate-500">
                v{guideData.schemaMeta.version}
              </span>
            </div>

            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {filteredModules.map((m, idx) => {
                const isSelected = selectedModuleId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedModuleId(m.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start gap-2.5 ${
                      isSelected
                        ? "bg-blue-50/90 border-l-4 border-l-[#12457a]"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-md text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? "bg-[#12457a] text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[14px] text-slate-900 leading-snug">
                        {m.name.split("(")[0].trim()}
                      </div>
                      <div className="text-[12px] font-mono text-slate-400 truncate mt-0.5">
                        {m.route}
                      </div>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setSelectedModuleId("__SCHEMA__")}
                className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start gap-2.5 ${
                  selectedModuleId === "__SCHEMA__"
                    ? "bg-indigo-50/90 border-l-4 border-l-indigo-600"
                    : "hover:bg-slate-50"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                    selectedModuleId === "__SCHEMA__"
                      ? "bg-indigo-600 text-white"
                      : "bg-indigo-50 text-indigo-700"
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[14px] text-slate-900 leading-snug">
                    Cấu trúc 16 Nhóm &amp; 4 Vai trò
                  </div>
                  <div className="text-[12px] text-slate-500 mt-0.5">
                    {guideData.schemaMeta.totalWorkgroups} nhóm · {guideData.schemaMeta.totalRoles} vai trò chuẩn
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Cột phải: Nội dung chi tiết của mục đang chọn */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            {selectedModuleId === "__SCHEMA__" ? (
              <div className="p-5 sm:p-6 space-y-5 text-[14.5px]">
                <div>
                  <h2 className="text-[17px] font-bold text-slate-900">
                    Cấu trúc Nghiệp vụ Động (Phiên bản {guideData.schemaMeta.version})
                  </h2>
                  <p className="text-[13.5px] text-slate-500 mt-0.5">
                    Đồng bộ trực tiếp từ cơ sở dữ liệu cấu hình bộ phiếu.
                  </p>
                </div>

                <div>
                  <h3 className="font-bold text-slate-800 text-[14.5px] mb-2.5">
                    16 Nhóm Công việc Cấp Xã
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {guideData.schemaMeta.workgroups.map((wg) => (
                      <div
                        key={wg.id}
                        className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="font-mono font-bold text-sky-800 text-[12.5px] bg-sky-50 px-1.5 py-0.5 rounded shrink-0">
                            {wg.id}
                          </span>
                          <span className="font-semibold text-slate-800 text-[13.5px] truncate">
                            {wg.title}
                          </span>
                        </div>
                        <span className="text-[12px] font-semibold text-slate-500 shrink-0">
                          {wg.topicsCount} CĐ
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <h3 className="font-bold text-slate-800 text-[14.5px] mb-2.5">
                    4 Cấp độ Năng lực theo Vai trò
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {guideData.schemaMeta.roles.map((role) => (
                      <div
                        key={role.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-[13.5px]"
                      >
                        <div className="font-bold text-sky-900 flex items-center justify-between">
                          <span>{role.title}</span>
                          <span className="font-mono text-[11.5px] text-slate-500 bg-white px-1.5 py-0.5 rounded border">
                            {role.id}
                          </span>
                        </div>
                        <div className="space-y-0.5 text-slate-700">
                          <div><strong>Mức 1:</strong> {role.level1}</div>
                          <div><strong>Mức 2:</strong> {role.level2}</div>
                          <div><strong>Mức 3:</strong> {role.level3}</div>
                          <div><strong>Mức 4:</strong> {role.level4}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              (() => {
                const activeMod =
                  guideData.modules.find((m) => m.id === selectedModuleId) ||
                  filteredModules[0] ||
                  guideData.modules[0];
                if (!activeMod) return null;

                return (
                  <div className="p-5 sm:p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[13px] font-bold px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
                            {activeMod.route}
                          </span>
                          <a
                            href={activeMod.route.includes("[token]") ? "/admin/campaigns" : activeMod.route}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[13.5px] text-sky-600 hover:text-sky-800 font-semibold"
                          >
                            <span>Mở trang</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                        <h3 className="text-[18px] font-bold text-slate-900">{activeMod.name}</h3>
                        <p className="text-[14.5px] text-slate-600 leading-relaxed">
                          {activeMod.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 shrink-0 sm:max-w-[220px] sm:justify-end">
                        {activeMod.allowedRoles.map((role, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[12px] font-semibold text-slate-700"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="p-4 rounded-xl bg-sky-50/60 border border-sky-100 space-y-2">
                        <div className="font-bold text-sky-950 text-[14.5px] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-sky-700" />
                          <span>Thao tác &amp; Chức năng chính</span>
                        </div>
                        <ul className="space-y-1.5 text-[14px] text-slate-700">
                          {activeMod.keyCapabilities.map((cap, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-600 shrink-0 mt-1.5" />
                              <span>{cap}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100 space-y-2">
                        <div className="font-bold text-amber-950 text-[14.5px] flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                          <span>Lưu ý &amp; Ràng buộc nghiệp vụ</span>
                        </div>
                        <ul className="space-y-1.5 text-[14px] text-slate-700">
                          {activeMod.operationalRules.map((rule, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0 mt-1.5" />
                              <span>{rule}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-[13px] space-y-1">
                      <div className="font-sans text-[12px] font-bold uppercase text-slate-500">
                        API Endpoints
                      </div>
                      {activeMod.apiEndpoints.map((ep, i) => (
                        <div key={i} className="text-[#0f3d6e]">{ep}</div>
                      ))}
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-slate-800 text-[14px] flex items-center gap-1.5">
                          <Edit3 className="w-4 h-4 text-slate-600" />
                          <span>Ghi chú Ban Chỉ đạo</span>
                        </div>
                        {editingSectionKey !== activeMod.id && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStartEdit(
                                activeMod.id,
                                guideData.adminCustomNotes[activeMod.id] || ""
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[13px] font-semibold text-slate-700 cursor-pointer"
                          >
                            Sửa ghi chú
                          </button>
                        )}
                      </div>

                      {editingSectionKey === activeMod.id ? (
                        <div className="space-y-2 pt-1">
                          <textarea
                            rows={3}
                            value={editNoteText}
                            onChange={(e) => setEditNoteText(e.target.value)}
                            placeholder="Nhập ghi chú hướng dẫn bổ sung..."
                            className="w-full p-2.5 rounded-lg border border-slate-300 text-[14px] text-slate-900 bg-white"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveNote(activeMod.id)}
                              disabled={isSavingNote}
                              className="px-3 py-1.5 rounded-lg civic-btn-primary font-bold text-[13.5px] flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{isSavingNote ? "Đang lưu..." : "Lưu ghi chú"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSectionKey(null)}
                              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-[13.5px] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[14px] text-slate-600">
                          {guideData.adminCustomNotes[activeMod.id] ? (
                            <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-slate-800">
                              {guideData.adminCustomNotes[activeMod.id]}
                            </div>
                          ) : (
                            <span className="italic">Chưa có ghi chú bổ sung.</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: DÀNH CHO CÁN BỘ KHẢO SÁT CẤP XÃ (PUBLIC SURVEY PORTAL)         */}
      {/* ========================================================================= */}
      {activeAudience === "SURVEY_RESPONDENT" && guideData && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6">
            <div>
              <span className="px-2.5 py-1 rounded-full text-[15px] font-bold bg-sky-100 text-sky-800">
                CẨM NANG NGƯỜI TRẢ LỜI CẤP XÃ
              </span>
              <h2 className="text-lg font-black text-slate-900 mt-2">
                Quy trình 4 Bước Tham gia Khảo sát Trực tuyến trên Di động
              </h2>
              <p className="text-[15px] sm:text-[16px] text-slate-500 mt-1">
                Bộ phiếu phiên bản {guideData.schemaMeta.version} gồm {guideData.schemaMeta.totalWorkgroups} nhóm công việc chuẩn hóa. Hệ thống tự động lưu trữ và bảo vệ danh tính 100%.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-[16px]">
                  <span className="w-6 h-6 rounded-lg bg-sky-700 text-white flex items-center justify-center text-[15px]">1</span>
                  <span>Bước 1: Điền Thông tin Hành chính (Phần I)</span>
                </div>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Quét mã QR của tỉnh bằng điện thoại hoặc nhấp vào đường link trong công văn. Chọn Tỉnh, Xã, Cơ quan (Đảng ủy, HĐND, UBND...) và chức danh thực tế của bạn.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-[16px]">
                  <span className="w-6 h-6 rounded-lg bg-sky-700 text-white flex items-center justify-center text-[15px]">2</span>
                  <span>Bước 2: Khai báo {guideData.schemaMeta.totalWorkgroups} Nhóm Công việc (Phần II)</span>
                </div>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Hệ thống tự động xếp các nhóm công việc thường gặp của chức vụ bạn lên đầu. Chọn 1 trong 4 trạng thái cho từng nhóm việc (Đang làm, Chưa có dịp, Chỉ phối hợp, Không được giao).
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-[16px]">
                  <span className="w-6 h-6 rounded-lg bg-sky-700 text-white flex items-center justify-center text-[15px]">3</span>
                  <span>Bước 3: Tự Đánh giá & Chọn Nhu cầu Học (Phần III)</span>
                </div>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Lần lượt trả lời từng nhóm được phân công: chọn vai trò → tự chấm điểm năng lực (Mức 1 đến 4) → chọn tối đa 2 khó khăn → chọn chuyên đề học và mức độ cấp thiết.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-[16px]">
                  <span className="w-6 h-6 rounded-lg bg-sky-700 text-white flex items-center justify-center text-[15px]">4</span>
                  <span>Bước 4: Chọn Hình thức Học & Gửi Phiếu (Phần IV)</span>
                </div>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  Chọn tối đa 2 hình thức học tập phù hợp (trong {guideData.schemaMeta.learningFormats.length} hình thức cho phép), ghi ý kiến tự do (nếu có) và nhấn nút &quot;Gửi kết quả khảo sát&quot;.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-1 text-[15px]">
              <strong className="flex items-center gap-2 text-emerald-800 text-[16px]">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Cam kết Không Thu thập Dữ liệu Nhận dạng Cá nhân (Zero-PII):
              </strong>
              <p className="leading-relaxed text-emerald-900/90">
                Phiếu khảo sát tuyệt đối không yêu cầu khai báo Họ tên, Số điện thoại, Email hay CCCD. Số liệu chỉ phục vụ mục đích xây dựng chương trình bồi dưỡng năng lực công vụ của Kiểm toán nhà nước.
              </p>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
