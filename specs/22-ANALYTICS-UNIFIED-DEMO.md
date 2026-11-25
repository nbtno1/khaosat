# 22. Phân tích B1–B6 dùng chung và trình diễn quản trị

Yêu cầu triển khai ngày 24/11/2026 áp dụng cho bản demo ba vai trò. Phương án này tiếp nối Spec 21 và kết quả rà soát hai cách xem B1–B6 trong ASSUMPTIONS-AND-OPEN-QUESTIONS.md.

- Một màn hình với sáu tab, vào B1 mặc định. Duy trì điều hướng theo địa bàn và đợt, chia sẻ cấu trúc, kiểu trình bày và thao tác đọc giữa Cục, Trường và Đơn vị. Mỗi bảng mở rộng chi tiết tại chỗ. Giữ cuộn nội bộ và tránh tràn ngang tại các viewport nghiệm thu.
- Cục đọc nội bộ hoặc xem bản đã bảo vệ. Trường và Đơn vị nhận dữ liệu đã bảo vệ từ máy chủ. Đơn vị chỉ thấy địa bàn được gán. Quy tắc bảo vệ cũng áp dụng cho KPI, đồ thị, chi tiết và số suy ra. Nguồn dữ liệu của chế độ đang xem nhất quán trong mọi tab.
- B1 trình bày số phiếu hợp lệ, ngoài đối tượng, mẫu B2–B6, phiếu loại và bối cảnh người trả lời. Phân tổ theo cơ quan, vị trí và tư cách. Lý do loại chỉ hiện theo quyền. B2 giữ 16 nhóm, mã nhóm, bốn trạng thái và mẫu số chung.
- B3 ưu tiên mẫu số, mức yêu cầu và tỷ lệ dưới chuẩn, mở chi tiết phân bố mức tự đánh giá và thiếu 1–3 mức. Dòng chưa có dịp riêng, ghi chú tự đánh giá luôn hiện. B4 giữ phân tổ đối tượng và thời điểm. B5 giữ mẫu số đang thực hiện và phân loại khó khăn. B6 giữ 5 hình thức và lưu ý chọn tối đa hai; chỉ dùng tỷ lệ phản hồi khi nguồn mẫu số được xác định.
- Địa bàn là bộ lọc chung trong demo. Hiện tên đợt khi chỉ có một, chọn đợt khi có nhiều đợt công bố. Không thêm bộ lọc nghiệp vụ làm thay đổi mẫu số nếu người dùng chỉ tìm hoặc sắp xếp dòng. B2 sắp theo trạng thái, B3 tra theo nhóm/vai trò, B4/B5 theo nhóm khi cần.
- Cục tiếp tục có các chức năng xuất được cấp riêng. Các truy vấn báo cáo và tệp xuất bám phạm vi hiện hành. Giữ hợp đồng dữ liệu nội bộ đã có cho các bên gọi API mặc định.
- Bàn giao một file HTML tiếng Việt tự chứa để giới thiệu phần quản trị, có vai trò, tuyến demo, cách nối phần phiếu với quản trị và ảnh thật đã kiểm tra. Các số liệu minh họa được ghi rõ.

Tác động ở UI, hợp đồng trình bày và truy vấn đọc theo đợt. Giữ schema, phiếu và dữ liệu hiện tại. Nghiệm thu trên ba phiên đăng nhập, kiểm tra B1–B6, RBAC/suppression, địa bàn và đợt, responsive, typecheck/lint/build và khả năng mở/in file demo.
