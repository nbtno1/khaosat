"use client";
import { useState } from "react";
import { Check, Copy, QrCode, ExternalLink } from "lucide-react";
import type { SafeUnitSurveyKit } from "@/lib/report-types";

export function UnitSurveyActions({ unitKit }: { unitKit: SafeUnitSurveyKit }) {
  const [copiedUnitLink, setCopiedUnitLink] = useState(false);
  const handleCopyUnitUrl = () => {
    if (!unitKit) return;
    const fullUrl =
      unitKit.surveyUrl.startsWith("http")
        ? unitKit.surveyUrl
        : `${window.location.origin}${unitKit.surveyUrl}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedUnitLink(true);
    setTimeout(() => setCopiedUnitLink(false), 2500);
  };

  const handleDownloadUnitQr = () => {
    if (!unitKit?.qrCodeDataUrl) return;
    const a = document.createElement("a");
    a.href = unitKit.qrCodeDataUrl;
    a.download = `Ma_QR_KhaoSat_${unitKit.provinceCode}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };
  return (
            <>
              <button
                type="button"
                onClick={handleCopyUnitUrl}
                className={`h-[40px] px-3.5 rounded-[10px] border inline-flex items-center gap-1.5 text-[14px] font-semibold transition-colors cursor-pointer ${copiedUnitLink
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white text-[#12457a] border-[#b7cde2] hover:bg-blue-50"
                  }`}
                title="Sao chép đường dẫn khảo sát của địa bàn để gửi xuống các xã/phường"
              >
                {copiedUnitLink ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedUnitLink ? "Đã chép link khảo sát" : "Chép link khảo sát"}</span>
              </button>

              {unitKit.qrCodeDataUrl && (
                <button
                  type="button"
                  onClick={handleDownloadUnitQr}
                  className="h-[40px] px-3.5 rounded-[10px] civic-btn-primary inline-flex items-center gap-1.5 text-[14px] font-semibold cursor-pointer"
                  title="Tải ảnh Mã QR khảo sát của địa bàn (.PNG)"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Tải Mã QR địa bàn</span>
                </button>
              )}

              <a
                href={unitKit.surveyUrl}
                target="_blank"
                rel="noreferrer"
                className="h-[40px] px-3 rounded-[10px] border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1.5 text-[14px] font-semibold"
                title="Mở xem biểu mẫu khảo sát trực tuyến của địa bàn"
              >
                <ExternalLink className="w-4 h-4 text-[#12457a]" />
                <span className="hidden xl:inline">Mở phiếu</span>
              </a>
            </>
  );
}
