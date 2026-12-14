"use client";
import Link from "next/link";
import { DuplicateReviewExplanation } from "./DuplicateReviewExplanation";
import { useAdminSession } from "@/components/admin/AdminSession";

export function ReadOnlyGuide() {
  const user = useAdminSession();
  const local = user.role === "LOCAL_COORDINATOR";
  const content = [
    [
      "Bắt đầu từ Tổng quan & Tiến độ",
      local
        ? "Tài khoản đơn vị hiển thị số liệu thu thập, nút lấy Link/QR địa bàn, tab độ phủ từng xã/phường và cơ cấu mẫu của đúng tỉnh/thành phố được phân công."
        : "Trang Tổng quan cung cấp tình hình triển khai tại 34 tỉnh, thành phố và 3.321 xã, phường theo cơ chế cuốn chiếu từng địa phương, không đặt chỉ tiêu cứng hay xếp hạng thi đua.",
    ],
    [
      "Đọc kết quả Phân tích 6 Bảng (B1–B6) & Xuất Excel",
      "B1: Cơ cấu người trả lời theo cơ quan, vị trí và tư cách. B2: Trạng thái đảm nhận 16 nhóm công việc. B3: Mức yêu cầu, tự đánh giá và khoảng thiếu hụt (Gap). B4: Chuyên đề cần học và mức độ cấp thiết. B5: Vướng mắc thực tế (trong/ngoài đào tạo). B6: Hình thức học tập ưu tiên.",
    ],
    [
      local
        ? "Xem & Tải Đề xuất Chương trình Đào tạo của đơn vị"
        : "Tạo tài khoản Đơn vị và duyệt đề xuất đào tạo",
      local
        ? "Tại mục Đề xuất đào tạo, xem và tải Word (.docx) của địa bàn được giao sau khi Trường hoặc Cục duyệt."
        : "Trường chỉ tạo tài khoản Đơn vị trong tỉnh được giao. Trường có thể thẩm tra phiếu nghi trùng, soạn đề xuất, tải Word nháp và duyệt đề xuất để Đơn vị xem và tải.",
    ],
    [
      "Quy tắc bảo vệ nhóm nhỏ (< 5 người)",
      "Các ô thống kê từ 1 đến 4 người và ô có thể dùng để tính ra số đó được ẩn trên màn hình và trong báo cáo tải xuống. Quy tắc áp dụng cả trên bản demo.",
    ],
  ];

  return (
    <div className="h-full min-h-0 flex flex-col overflow-hidden p-4 sm:p-7 gap-4">
      <header className="shrink-0">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0e1c2e]">
          Hướng dẫn sử dụng dành cho {local ? "Đơn vị địa phương" : "Trường Đào tạo & Bồi dưỡng NVKT"}
        </h1>
        <p className="text-base text-slate-600 mt-1.5">
          {user.organization} · {local ? "Lấy link khảo sát, đọc B1–B6 và tải đề xuất đã duyệt." : "Tạo tài khoản Đơn vị, thẩm tra phiếu và duyệt đề xuất."}
        </p>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pb-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {content.map(([title, body], i) => (
            <section
              key={title}
              className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-2xs flex flex-col gap-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#12457a] text-white text-[13.5px] font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <h2 className="text-[16px] font-bold text-[#123f70] leading-snug">{title}</h2>
              </div>
              <p className="text-[14.5px] leading-relaxed text-slate-700">{body}</p>
            </section>
          ))}
        </div>
        {local && <DuplicateReviewExplanation />}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-[#12457a] font-semibold text-[14px] hover:bg-blue-100 transition-colors"
            href="/admin/analytics"
          >
            Mở Phân tích B1–B6 →
          </Link>
          <Link
            className="px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-[#12457a] font-semibold text-[14px] hover:bg-blue-100 transition-colors"
            href="/admin/training-proposals"
          >
            Xem Đề xuất Đào tạo →
          </Link>
        </div>
      </div>
    </div>
  );
}
