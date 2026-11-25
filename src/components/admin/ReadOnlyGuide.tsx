"use client";
import Link from "next/link";
import { DuplicateReviewExplanation } from "./DuplicateReviewExplanation";
import {useAdminSession} from "@/components/admin/AdminSession";
export function ReadOnlyGuide(){
 const user=useAdminSession(),local=user.role==="LOCAL_COORDINATOR";
 const content=[
  ["Bắt đầu từ Tổng quan",local?"Bạn chỉ nhìn thấy địa bàn được gán cho tài khoản. Nếu chưa đúng đơn vị, liên hệ Cục CNTT để điều chỉnh phạm vi.":"Trang Tổng quan cho biết tiến độ trong phạm vi báo cáo được cấp. Tài khoản Trường chỉ xem và tra cứu."],
  ["Đọc bảng B1–B6","B1: người trả lời. B2: trạng thái công việc. B3: mức yêu cầu, tự đánh giá và Gap. B4: nội dung cần học. B5: khó khăn. B6: hình thức học."],
  ["Hiểu đúng Gap","Gap = mức yêu cầu − mức tự đánh giá. Gap > 0 là dưới chuẩn theo tự đánh giá; chưa đồng nhất với năng lực đã được kiểm chứng. Người chưa có dịp thực hiện được tính riêng; không dùng số liệu để xếp hạng địa phương."],
  ["Vì sao một số ô bị ẩn?","Với dữ liệu khảo sát thật, nhóm từ 1 đến 4 người không được công bố và hệ thống có thể ẩn thêm ô hoặc chỉ số liên quan để tránh suy ngược số liệu (số 0 vẫn được giữ khi không phải ẩn cả dòng). Riêng bản demo minh họa hiện hiển thị đầy đủ cả số đếm nhỏ để dễ kiểm tra cấu trúc báo cáo."],
  [local?"Muốn xem địa bàn khác?":"Đọc đề xuất đào tạo",local?"Tài khoản đơn vị không được tự đổi phạm vi. Hãy gửi yêu cầu cho Cục CNTT; không dùng bộ lọc hoặc URL để truy cập ngoài địa bàn.":"Chỉ các đề xuất đã được duyệt được hiển thị. Không có bản nháp, thao tác chỉnh sửa hay phê duyệt trong tài khoản Trường."],
  ["Gửi yêu cầu điều chỉnh","Liên hệ cán bộ Cục CNTT phụ trách hệ thống và nêu tên chức năng, địa bàn, nội dung cần điều chỉnh. Demo chưa tích hợp gửi yêu cầu trực tuyến; trang này không giả lập việc gửi."],
  ["Dữ liệu và tài khoản demo","Môi trường cổng 3001 dùng database minh họa riêng. Các số liệu và tài liệu có nhãn DEMO không phải kết quả khảo sát thật. Mật khẩu tạm sẽ được thay bằng cơ chế cấp tài khoản chính thức sau."]
 ];
 return <div className="h-full min-h-0 flex flex-col overflow-hidden p-4 sm:p-7 gap-4"><header className="shrink-0"><h1 className="text-2xl sm:text-3xl font-bold">Hướng dẫn dành cho {local?"đơn vị":"Trường"}</h1><p className="text-base text-slate-600 mt-2">{user.organization} · Chỉ xem</p></header><div className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-4">{content.map(([title,body],i)=><section key={title} className="bg-white border rounded-xl p-5"><h2 className="text-lg font-semibold text-[#123f70]">{i+1}. {title}</h2><p className="mt-2 text-base leading-relaxed text-slate-700">{body}</p></section>)}{local && <DuplicateReviewExplanation />}<Link className="inline-block py-3 text-[#12457a] underline" href="/admin/analytics">Mở phân tích kết quả B1–B6 →</Link></div></div>;
}
