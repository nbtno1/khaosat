"use client";

import type { RefObject } from "react";
import { CircleHelp, LockKeyhole, ShieldCheck, X } from "lucide-react";

export function AnalyticsNumberHelp({ dialogRef, demo }: { dialogRef: RefObject<HTMLDialogElement | null>; demo: boolean }) {
  return <dialog ref={dialogRef} aria-labelledby="analytics-help-title"
    className="m-auto max-h-[88dvh] w-[min(calc(100vw-2rem),42rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-[#10283f]/55"
    onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}>
    <div className="p-4 sm:p-6">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <h2 id="analytics-help-title" className="flex items-center gap-2 text-xl font-bold text-[#102d49]">
          <CircleHelp className="size-5 shrink-0 text-[#146098]" aria-hidden="true" /> Cách đọc số liệu
        </h2>
        <button type="button" aria-label="Đóng giải thích" onClick={() => dialogRef.current?.close()} autoFocus
          className="grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#12457a]">
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      {demo ? <section className="my-4 rounded-xl border border-blue-200 bg-blue-50 p-3.5">
        <h3 className="mb-1 font-bold text-[#12457a]">Số liệu tổng hợp</h3>
        <p className="text-[15px] leading-relaxed">Cả ba vai trò đọc cùng một cách trình bày ở B1–B6. Các số đếm trong demo được hiển thị theo địa bàn và đợt đang chọn, kể cả khi chỉ có một vài người. Đơn vị xem kết quả của địa bàn được gán.</p>
      </section> : <div className="grid gap-3 py-4 sm:grid-cols-2">
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-3.5">
          <h3 className="mb-1 flex items-center gap-2 font-bold text-[#12457a]">
            <LockKeyhole className="size-4 shrink-0" aria-hidden="true" /> Nội bộ
          </h3>
          <p className="text-[15px] leading-relaxed">Cục CNTT được xem số liệu tổng hợp đầy đủ trong địa bàn và đợt đang chọn, gồm cả số đếm nhỏ và lý do loại phiếu. Dữ liệu từng phiếu có chức năng xuất riêng.</p>
        </section>
        <section className="rounded-xl border border-teal-200 bg-teal-50 p-3.5">
          <h3 className="mb-1 flex items-center gap-2 font-bold text-teal-900">
            <ShieldCheck className="size-4 shrink-0" aria-hidden="true" /> Đã bảo vệ nhóm nhỏ
          </h3>
          <p className="text-[15px] leading-relaxed">Máy chủ ẩn số đếm từ 1 đến 4. Một số ô, tỷ lệ hoặc cả dòng liên quan cũng có thể được ẩn để tránh suy ra số người. Trường và Đơn vị luôn xem bản này. Cục có thể chọn để xem trước.</p>
        </section>
      </div>}

      <dl className="divide-y divide-slate-200 text-[15px] leading-relaxed">
        <div className="py-2.5">
          <dt className="font-bold text-[#102d49]">{demo ? "0 và —" : "Ẩn · 0 · —"}</dt>
          <dd>{!demo && "“Ẩn” là số liệu được bảo vệ. "}“0” là giá trị bằng không. “—” cho biết chưa có giá trị để hiển thị, chẳng hạn thiếu mẫu số để tính tỷ lệ.</dd>
        </div>
        <div className="py-2.5">
          <dt className="font-bold text-[#102d49]">Mẫu số</dt>
          <dd>Số người đủ điều kiện dùng để tính tỷ lệ. B2 dùng mẫu chung, B3 tính theo nhóm và vai trò, B5 tính trên số người đang thực hiện công việc.</dd>
        </div>
        <div className="py-2.5">
          <dt className="font-bold text-[#102d49]">Ngoài đối tượng và phiếu đã loại</dt>
          <dd>Phiếu hợp lệ ngoài đối tượng xuất hiện ở B1. B2–B6 dùng phiếu hợp lệ trong đối tượng. Phiếu đã loại được thống kê riêng ở B1 để đối soát.</dd>
        </div>
        <div className="py-2.5">
          <dt className="font-bold text-[#102d49]">Dưới chuẩn và Gap trong B3</dt>
          <dd>Gap = mức yêu cầu − mức tự đánh giá. Gap dương nghĩa là tự đánh giá thấp hơn mức yêu cầu. Đây là kết quả tự đánh giá.</dd>
        </div>
      </dl>
    </div>
  </dialog>;
}
