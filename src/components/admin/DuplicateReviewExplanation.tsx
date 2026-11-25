"use client";

import { useState } from "react";
import { CheckCircle2, FileSearch, Info } from "lucide-react";

const signals = [
  ["Xã, phường", "Cùng xã A"], ["Cơ quan", "Cùng bộ phận tài chính"],
  ["Vị trí việc làm", "Cùng vị trí chuyên viên"], ["16 nhóm việc ở Câu 6", "Giống cả 16 trạng thái"],
];

const cases = [
  { title: "Hai người làm cùng vị trí", evidence: "Đơn vị xác minh có hai cán bộ khác nhau thực hiện công việc tương tự.", outcome: "Trường có thể chốt tính cả hai phiếu sau khi xác minh." },
  { title: "Một người nộp lại", evidence: "Đơn vị xác minh một cán bộ gửi lại. Phiếu được xác nhận là bản chính thức có thể là phiếu trước hoặc sau.", outcome: "Trường chọn bản chính thức, loại bản còn lại khỏi tổng hợp và ghi lý do. Cả hai bản vẫn được lưu." },
  { title: "Chưa đủ căn cứ", evidence: "Chỉ thấy giống 4 dấu hiệu. Thời điểm gửi hoặc phần trả lời khác chưa đủ xác nhận người gửi.", outcome: "Giữ trạng thái chờ rà soát và chuyển xác minh thêm." },
];

export function DuplicateReviewExplanation({ open = false }: { open?: boolean }) {
  const [example, setExample] = useState(0);
  return <details className="civic-panel rounded-[14px]" open={open || undefined}>
    <summary className="cursor-pointer px-4 py-3.5 text-base font-bold text-[#12457a] marker:text-[#12457a]">
      Nghi trùng là gì? Xem ví dụ
    </summary>
    <div className="space-y-4 border-t border-slate-200 p-4 sm:p-5">
      <p className="flex items-start gap-2 text-slate-700">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#12457a]" aria-hidden="true" />
        Trong cùng đợt, hệ thống đánh dấu phiếu khi bốn dấu hiệu dưới đây giống nhau. Cờ nghi trùng chỉ là tín hiệu để kiểm tra. Các phần trả lời khác có thể khác nhau.
      </p>
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
        <p className="flex items-center gap-2 font-semibold text-slate-800"><FileSearch className="h-5 w-5 text-[#12457a]" aria-hidden="true" /> Ví dụ minh họa · Phiếu A và Phiếu B</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">
          {signals.map(([label, value]) => <div key={label} className="rounded-lg bg-white p-3 border border-slate-200">
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 flex items-center gap-2 font-medium"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />{value}</dd>
          </div>)}
        </dl>
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold">Sau khi đối chiếu, xác minh được gì?</legend>
        <div className="flex flex-wrap gap-2">
          {cases.map((item, index) => <button key={item.title} type="button" aria-pressed={example === index} onClick={() => setExample(index)}
            className={example === index ? "min-h-11 rounded-lg bg-[#12457a] px-3 text-white font-semibold" : "min-h-11 rounded-lg border bg-white px-3 text-[#12457a] hover:bg-slate-50"}>{item.title}</button>)}
        </div>
        <div role="status" className="mt-3 space-y-1 rounded-lg border-l-4 border-[#12457a] bg-sky-50 p-3">
          <p>{cases[example].evidence}</p>
          <p className="font-semibold">{cases[example].outcome}</p>
        </div>
      </fieldset>
      <p className="text-sm text-slate-600">Ví dụ chỉ minh họa cách ra quyết định. Các lựa chọn ở đây không cập nhật phiếu.</p>
    </div>
  </details>;
}

export function DuplicateReviewSteps() {
  return <section className="civic-panel rounded-[14px] p-4 sm:p-5">
    <h2 className="text-lg font-bold">Ai xử lý nghi trùng?</h2>
    <ol className="mt-3 grid gap-3 md:grid-cols-3">
      <li className="rounded-lg border border-slate-200 p-3"><strong>1. Đơn vị xác minh</strong><p className="mt-1 text-slate-600">Phản hồi khi được giao, dựa trên căn cứ trong địa bàn.</p></li>
      <li className="rounded-lg border border-slate-200 p-3"><strong>2. Trường thẩm tra và chốt</strong><p className="mt-1 text-slate-600">Đối chiếu căn cứ, chốt tính hoặc loại từng phiếu.</p></li>
      <li className="rounded-lg border border-slate-200 p-3"><strong>3. Cục kiểm tra</strong><p className="mt-1 text-slate-600">Xem lịch sử và sửa quyết định khi cần, kèm lý do mới.</p></li>
    </ol>
    <p className="mt-3 text-sm text-slate-600">Giao ca và nhận phản hồi từ đơn vị vẫn là bước đề xuất. Trường có thể chốt trong demo khi đã có căn cứ.</p>
  </section>;
}
