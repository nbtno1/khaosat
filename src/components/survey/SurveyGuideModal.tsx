"use client";

import React from "react";
import { X, ShieldCheck, BookOpen, CheckCircle2, Info } from "lucide-react";

interface SurveyGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: 1,
    title: "Thông tin chung",
    desc: "Chọn Tỉnh/TP, Xã/Phường, Cơ quan và Vị trí việc làm hiện tại.",
  },
  {
    num: 2,
    title: "Nhóm công việc theo vị trí",
    desc: "Vị trí trong danh mục hiện các nhóm gợi ý. Chọn “Vị trí khác” để trả lời đủ 16 nhóm.",
  },
  {
    num: 3,
    title: "Đánh giá & Nhu cầu học",
    desc: "Chấm mức năng lực (1–4), chọn tối đa 2 khó khăn và chuyên đề cần bồi dưỡng.",
  },
  {
    num: 4,
    title: "Hình thức học & Gửi",
    desc: "Chọn tối đa 2 hình thức học phù hợp rồi bấm “Gửi kết quả khảo sát”.",
  },
];

export const SurveyGuideModal: React.FC<SurveyGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#0e2d52] to-[#164b87] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-sky-100">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-[16px] sm:text-[17px] font-bold leading-snug">
                Hướng dẫn nhanh (4 bước điền phiếu)
              </h2>
              <p className="text-[12px] text-sky-200">
                Thời gian thực hiện dự kiến: 5–7 phút · Phiên bản 3.3
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-slate-700">
          {/* 4 Bước dạng lưới 2x2 gọn nhẹ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 flex items-start gap-3"
              >
                <span className="w-7 h-7 rounded-lg bg-[#12457a] text-white font-bold text-[13.5px] flex items-center justify-center shrink-0">
                  {s.num}
                </span>
                <div>
                  <div className="font-bold text-slate-900 text-[14px] leading-snug">
                    {s.title}
                  </div>
                  <p className="text-[13px] text-slate-600 mt-0.5 leading-snug">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* 3 Lưu ý ngắn gọn */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-[13px]">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <Info className="w-4 h-4 text-[#12457a]" />
              <span>Lưu ý ngắn gọn khi trả lời</span>
            </div>
            <ul className="space-y-1.5 text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Thang năng lực 1–4:</strong> 1 (Chưa vững) · 2 (Cơ bản) · 3 (Thành thạo) · 4 (Chuyên sâu).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Kết thúc sớm:</strong> Nếu không làm nhóm việc nào (chỉ phối hợp hoặc không được giao), phiếu dừng ngay sau Bước 2.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Ẩn danh 100%:</strong> Không thu thập Họ tên, SĐT, Email hay CCCD.
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <span className="text-[12px] text-slate-500">
            Trường Đào tạo &amp; Bồi dưỡng NVKT
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#12457a] hover:bg-[#0e3660] text-white font-bold text-[13.5px] transition-colors cursor-pointer"
          >
            Đã hiểu, bắt đầu làm bài
          </button>
        </div>
      </div>
    </div>
  );
};
