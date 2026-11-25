# 19. Không gian làm việc Trường, Đơn vị và giải thích nghi trùng

> Quyền chốt nghi trùng áp dụng theo [Spec 20](20-SCHOOL-DUPLICATE-DECISION.md). Trường thẩm tra và chốt; Cục có quyền kiểm tra và sửa.

Phạm vi demo theo yêu cầu mới. Trường có 6 mục: Tổng quan, Đợt khảo sát, Rà soát nghi trùng, Phân tích B1–B6, Đề xuất đào tạo, Hướng dẫn. Đơn vị có 2 mục nghiệp vụ: Tổng quan và Phân tích B1–B6. Hướng dẫn của đơn vị mở từ nội dung trang. Cả hai dùng khung và thành phần hiển thị của Cục.

| Chức năng | Cục | Trường | Đơn vị |
|---|---|---|---|
| Tổng quan, B1–B6 | Hiện hành | Chỉ đọc, chọn tỉnh | Chỉ đọc tỉnh được gán |
| Đợt khảo sát | Sổ link, QR hiện hành | Tên, lịch, trạng thái đợt đã mở/đóng | Không cấp |
| Nghi trùng | Kiểm tra và quyết định hiện hành | Xem số liệu tổng hợp đã bảo vệ, xem tình huống minh họa | Theo dõi phiếu chờ rà soát trong tổng quan |
| Đề xuất | Hiện hành | Chỉ đọc bản APPROVED | Không cấp |

Trường dùng API riêng với danh sách trường cho phép. Không dùng API sổ link/QR hoặc API chi tiết từng phiếu của Cục. API quyết định giữ quyền Cục. Đơn vị giữ kiểm tra phạm vi phía máy chủ. Giao diện demo không mở chức năng xác minh thật.

## Nghi trùng

Cờ nghi trùng dựa trên cùng xã/phường, cơ quan, vị trí và 16 trạng thái Câu 6 giống nhau trong đợt. Các phần còn lại có thể khác. Cờ là tín hiệu cần kiểm tra. Hai người khác nhau cùng vị trí có thể trả lời giống nhau. Phiếu chờ không được đưa vào tập phiếu hợp lệ B2–B6. Phiếu loại vẫn lưu để đối soát.

Luồng **đề xuất cho giai đoạn nghiệp vụ**: Cục hoặc Trường giao ca cần xác minh → đơn vị phản hồi có căn cứ trong phạm vi được giao → Trường thẩm tra, đề nghị giữ từng phiếu hoặc chỉ tính một phiếu nếu xác nhận gửi lại → Cục duyệt quyết định và ghi lý do → đơn vị xem kết quả được phép công bố. Có nhánh “chưa đủ căn cứ”. Đơn vị không nhận toàn bộ phiếu, không chọn xóa hoặc loại. Quyền và dữ liệu ở mức ca, người duyệt thay Cục, trường thông tin được chia sẻ và SLA cần chốt trước khi chạy quy trình thật. Demo minh họa tương tác trong bộ nhớ trình duyệt, có nhãn minh họa.

## Tác động và nghiệm thu

- Database: đọc DB demo hiện có; không tạo kết quả/sửa phiếu để minh họa. Không migration.
- API: thêm 2 GET theo quyền để đọc thông tin đợt và thống kê nghi trùng, dữ liệu từng phiếu/link tiếp tục tách riêng. Trường và Đơn vị không gọi được API quyết định.
- UI: 6/2 mục, chung khung bảng/thẻ; luồng tìm tỉnh → B1–B6; xem bảng ở 320px bằng các thẻ mở chi tiết trong vùng cuộn nội bộ; giải thích 4 dấu hiệu và quyết định cần làm theo từng vai trò.
- Nghiệm thu: đăng nhập hai nhóm; xác minh menu và giới hạn; mở 6 bảng ở 320×568, 390×844 và desktop; chọn tình huống nghi trùng minh họa, Trường xem đợt và đề xuất; loại bỏ thao tác ngầm chọn phiếu mới nhất của Cục.
