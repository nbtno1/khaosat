"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { Part1Data } from "@/lib/validations/survey.schema";
import { SurveyLinkMeta } from "@/hooks/useSurveyFormState";
import { filterActiveSurveyAgencies } from "@/lib/survey-part1-catalog";
import { Select } from "@/components/common/Select";
import { ArrowRight, AlertCircle, Lock } from "lucide-react";
import { scrollToQuestion } from "@/lib/survey-scroll";

interface StepGeneralInfoProps {
  part1: Partial<Part1Data>;
  setPart1: React.Dispatch<React.SetStateAction<Partial<Part1Data>>>;
  linkMeta: SurveyLinkMeta;
  onNext: () => void;
  hasPositionMapping: boolean;
}

const CAPACITIES = [
  { id: "CAN_BO", title: "Cán bộ" },
  { id: "CONG_CHUC", title: "Công chức" },
  { id: "VIEN_CHUC", title: "Viên chức" },
  { id: "DAI_BIEU_HDND", title: "Đại biểu Hội đồng nhân dân" },
  { id: "KHONG_CHUYEN_TRACH", title: "Người hoạt động không chuyên trách" },
  { id: "NGUOI_LAO_DONG", title: "Người lao động" },
  { id: "KHAC", title: "Khác (ghi rõ)" },
] as const;

export const StepGeneralInfo: React.FC<StepGeneralInfoProps> = ({
  part1,
  setPart1,
  linkMeta,
  onNext,
  hasPositionMapping,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [communeQuery, setCommuneQuery] = useState("");
  const errorNotice = useRef<HTMLDivElement>(null);
  const fold = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
  const matchingCommunes = linkMeta.communes.filter(commune =>
    commune.code === part1.communeCode || fold(commune.code + " " + commune.name).includes(fold(communeQuery.trim())));
  useEffect(() => {
    if (errorMsg) errorNotice.current?.focus({ preventScroll: true });
  }, [errorMsg]);

  const agencies = useMemo(() => {
    return filterActiveSurveyAgencies(linkMeta.part1Agencies);
  }, [linkMeta.part1Agencies]);

  const selectedAgency = useMemo(() => {
    return agencies.find(
      (a) => a.code === part1.agencyCode || a.baseAgencyCode === part1.agencyCode
    );
  }, [agencies, part1.agencyCode]);

  const currentPositions = selectedAgency?.positions || [];

  const handleAgencyChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const code = e.target.value;
    const agency = agencies.find((a) => a.code === code || a.baseAgencyCode === code);
    setPart1((prev) => ({
      ...prev,
      agencyCode: agency?.baseAgencyCode || code,
      agencyName: agency?.name || "",
      positionCode: "",
      positionName: "",
      positionOtherText: "",
    }));
  };

  const handlePositionChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const code = e.target.value;
    const pos = currentPositions.find((p) => p.code === code);
    setPart1((prev) => ({
      ...prev,
      positionCode: code,
      positionName: pos?.name || "",
      positionOtherText: code.includes("KHAC") ? prev.positionOtherText : "",
    }));
  };

  const handleCommuneChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const code = e.target.value;
    const commune = linkMeta.communes.find((c) => c.code === code);
    setPart1((prev) => ({
      ...prev,
      communeCode: code,
      communeName: commune?.name || "",
      districtName: commune?.districtName || "Quận/Huyện",
    }));
  };

  const toggleCapacity = (capId: Part1Data["capacities"][number]) => {
    setPart1((prev) => {
      const existing = prev.capacities || [];
      const updated = existing.includes(capId)
        ? existing.filter((c) => c !== capId)
        : [...existing, capId];
      return {
        ...prev,
        capacities: updated,
        capacityOtherText: updated.includes("KHAC") ? prev.capacityOtherText : "",
      };
    });
  };

  const validateAndProceed = () => {
    if (!part1.communeCode) {
      setErrorMsg("Vui lòng chọn Xã, phường, thị trấn nơi công tác.");
      scrollToQuestion("question-1");
      return;
    }
    if (!part1.agencyCode) {
      setErrorMsg("Vui lòng chọn Cơ quan, đơn vị công tác.");
      scrollToQuestion("question-2");
      return;
    }
    if (!part1.positionCode) {
      setErrorMsg("Vui lòng chọn Vị trí việc làm hiện tại.");
      scrollToQuestion("question-3");
      return;
    }
    if (!hasPositionMapping) {
      setErrorMsg("Vị trí này chưa được cấu hình nhóm việc. Vui lòng liên hệ đầu mối địa phương.");
      return;
    }
    if (part1.positionCode.includes("KHAC") && !part1.positionOtherText?.trim()) {
      setErrorMsg("Vui lòng ghi rõ chức danh vị trí việc làm khác của đồng chí.");
      scrollToQuestion("question-3-other");
      return;
    }
    if (!part1.capacities || part1.capacities.length === 0) {
      setErrorMsg("Vui lòng tích chọn ít nhất một tư cách làm việc.");
      scrollToQuestion("question-4");
      return;
    }
    if (part1.capacities.includes("KHAC") && !part1.capacityOtherText?.trim()) {
      setErrorMsg("Vui lòng ghi rõ tư cách làm việc khác.");
      scrollToQuestion("question-4-other");
      return;
    }
    if (!part1.experienceYears) {
      setErrorMsg("Vui lòng chọn số năm làm công việc tài chính, tài sản công.");
      scrollToQuestion("question-5");
      return;
    }

    setErrorMsg(null);
    onNext();
  };

  return (
    <div className="divide-y divide-slate-100">
      {errorMsg && (
        <div role="alert" tabIndex={-1} ref={errorNotice} className="mb-6 bg-rose-50 border border-rose-200 text-rose-800 p-4 rounded-xl flex items-center gap-3 text-[15.5px] font-medium">
          <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Câu 1: Địa bàn công tác */}
      <section id="question-1" className="pb-7 transition-all">
        <h3 className="text-[20px] sm:text-[21px] font-bold text-[#0e1c2e] leading-snug mb-4">
          Câu 1. Địa bàn công tác hiện tại <span className="text-rose-600">*</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-[15.5px] font-semibold text-slate-600 mb-2">
              Tỉnh, thành phố
            </label>
            <div className="relative flex items-center">
              <input
                type="text"
                readOnly
                value={linkMeta.provinceName}
                className="w-full min-h-[54px] bg-[#f4f6f9] border-[1.5px] border-slate-200 text-slate-600 rounded-[11px] px-4 pr-11 text-[18px] font-medium cursor-not-allowed"
              />
              <Lock className="w-[18px] h-[18px] text-slate-400 absolute right-4 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="survey-commune-search" className="block text-sm font-semibold text-slate-700">Tìm xã, phường theo tên hoặc mã</label>
            <input id="survey-commune-search" type="search" value={communeQuery} onChange={event => setCommuneQuery(event.target.value)}
              className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-base" />
          <Select
            label="Xã, phường, thị trấn"
            required
            sizeVariant="lg"
            value={part1.communeCode || ""}
            onChange={handleCommuneChange}
          >
            <option value="">Chọn xã, phường, thị trấn...</option>
            {matchingCommunes.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} {c.districtName ? `(${c.districtName})` : ""}
              </option>
            ))}
          </Select>
          {matchingCommunes.length === 0 && <p role="status" className="text-sm text-slate-600">Không tìm thấy xã, phường theo từ khóa.</p>}
          </div>
        </div>
      </section>

      {/* Câu 2 & 3: Cơ quan và Vị trí việc làm */}
      <section className="py-7 transition-all">
        <h3 className="text-[20px] sm:text-[21px] font-bold text-[#0e1c2e] leading-snug mb-4">
          Câu 2–3. Cơ quan và vị trí việc làm hiện tại <span className="text-rose-600">*</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div id="question-2">
            <Select
              label="Câu 2. Cơ quan, đơn vị công tác"
              required
              sizeVariant="lg"
              value={part1.agencyCode || ""}
              onChange={handleAgencyChange}
            >
              <option value="">Chọn cơ quan, đơn vị...</option>
              {agencies.map((a) => (
                <option key={a.code} value={a.baseAgencyCode}>
                  {a.name}
                </option>
              ))}
            </Select>
          </div>

          <div id="question-3">
            <Select
              label="Câu 3. Vị trí việc làm hiện tại"
              required
              sizeVariant="lg"
              disabled={!part1.agencyCode}
              value={part1.positionCode || ""}
              onChange={handlePositionChange}
            >
              <option value="">
                {part1.agencyCode ? "Chọn vị trí việc làm..." : "Chọn cơ quan, đơn vị trước"}
              </option>
              {currentPositions.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {part1.positionCode?.includes("KHAC") && (
          <div id="question-3-other" className="mt-4 transition-all">
            <label htmlFor="survey-position-other" className="block text-[15.5px] font-semibold text-slate-700 mb-2">
              Ghi rõ chức danh vị trí khác <span className="text-rose-600">*</span>
            </label>
            <input
              id="survey-position-other"
              type="text"
              value={part1.positionOtherText || ""}
              onChange={(e) =>
                setPart1((prev) => ({ ...prev, positionOtherText: e.target.value }))
              }
              placeholder="Ví dụ: Cán bộ giao thông - thủy lợi..."
              className="w-full min-h-[54px] bg-[#f8fafc] hover:bg-white focus:bg-white border-[1.5px] border-slate-300 text-[#0e1c2e] rounded-[11px] px-4 text-[18px] focus:outline-none focus:border-[#12457a] focus:ring-4 focus:ring-[#12457a]/12 transition-all"
            />
          </div>
        )}
      </section>

      {/* Câu 4: Tư cách làm việc */}
      <section id="question-4" className="py-7 transition-all">
        <h3 className="text-[20px] sm:text-[21px] font-bold text-[#0e1c2e] leading-snug mb-1.5">
          Câu 4. Tư cách làm việc của đồng chí <span className="text-rose-600">*</span>
        </h3>
        <p className="text-[15.5px] text-slate-500 mb-4">
          Có thể chọn nhiều mục nếu kiêm nhiệm.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {CAPACITIES.map((cap) => {
            const checked = part1.capacities?.includes(cap.id);
            return (
              <label
                key={cap.id}
                className={`min-h-[52px] flex items-center gap-3.5 px-4 py-3 rounded-[11px] border-[1.5px] cursor-pointer transition-all select-none ${
                  checked
                    ? "bg-[#eef5fc] border-[#1d5ca3] text-[#0b2a4a] font-semibold shadow-2xs"
                    : "bg-white hover:bg-[#f8fafc] border-slate-200/90 text-slate-800"
                }`}
              >
                <input
                  type="checkbox"
                  checked={!!checked}
                  onChange={() => toggleCapacity(cap.id)}
                  className="w-5 h-5 rounded border-slate-300 text-[#12457a] focus:ring-[#12457a] shrink-0"
                />
                <span className="text-[17px] leading-snug">{cap.title}</span>
              </label>
            );
          })}
        </div>

        {part1.capacities?.includes("KHAC") && (
          <div id="question-4-other" className="mt-4 transition-all">
            <label className="block text-[15.5px] font-semibold text-slate-700 mb-2">
              Ghi rõ tư cách làm việc khác <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              value={part1.capacityOtherText || ""}
              onChange={(e) =>
                setPart1((prev) => ({ ...prev, capacityOtherText: e.target.value }))
              }
              placeholder="Ghi rõ tư cách làm việc..."
              className="w-full min-h-[54px] bg-[#f8fafc] hover:bg-white focus:bg-white border-[1.5px] border-slate-300 text-[#0e1c2e] rounded-[11px] px-4 text-[18px] focus:outline-none focus:border-[#12457a] focus:ring-4 focus:ring-[#12457a]/12 transition-all"
            />
          </div>
        )}
      </section>

      {/* Câu 5: Số năm kinh nghiệm */}
      <section id="question-5" className="py-7 transition-all">
        <h3 className="text-[20px] sm:text-[21px] font-bold text-[#0e1c2e] leading-snug mb-4">
          Câu 5. Số năm làm công việc liên quan đến tài chính - ngân sách, tài sản công{" "}
          <span className="text-rose-600">*</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[
            { id: "UNDER_1", label: "Dưới 1 năm" },
            { id: "FROM_1_TO_3", label: "Từ 1 đến 3 năm" },
            { id: "OVER_3", label: "Trên 3 năm" },
          ].map((exp) => {
            const active = part1.experienceYears === exp.id;
            return (
              <label
                key={exp.id}
                className={`min-h-[54px] flex items-center gap-3 px-4 py-3 rounded-[11px] border-[1.5px] cursor-pointer transition-all select-none ${
                  active
                    ? "bg-[#eef5fc] border-[#1d5ca3] text-[#0b2a4a] font-semibold shadow-2xs"
                    : "bg-white hover:bg-[#f8fafc] border-slate-200/90 text-slate-800"
                }`}
              >
                <input
                  type="radio"
                  name="experienceYears"
                  checked={active}
                  onChange={() =>
                    setPart1((prev) => ({
                      ...prev,
                      experienceYears: exp.id as Part1Data["experienceYears"],
                    }))
                  }
                  className="w-5 h-5 text-[#12457a] border-slate-300 focus:ring-[#12457a]"
                />
                <span className="text-[17px]">{exp.label}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Nút Tiếp tục sang Bước 2 */}
      <div className="pt-7 flex justify-end">
        <button
          type="button"
          onClick={validateAndProceed}
          className="h-[54px] px-7 rounded-[12px] civic-btn-primary text-[17.5px] font-bold inline-flex items-center gap-2.5 shadow-sm cursor-pointer active:scale-[0.99] transition-all"
        >
          <span>Tiếp tục sang Phần II</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
