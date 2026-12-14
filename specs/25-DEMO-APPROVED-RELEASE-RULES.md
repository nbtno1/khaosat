# 25. Quy tắc đã chốt cho bản demo

Ngày 12/12/2026, chủ nghiệp vụ duyệt L01, L02, L03, L04, L09 và chuẩn bị triển khai D01, D02, D07 cho worktree `admin-three-groups-demo`.

## Khảo sát và phiếu gốc

- Khi nhận phiếu, máy chủ lấy tỉnh, đợt và schema đã duyệt từ liên kết đang mở. Xã phải thuộc tỉnh của liên kết và đang hoạt động. Cơ quan, vị trí, nhóm việc, mức đánh giá, chuyên đề và hình thức học phải khớp danh mục áp dụng.
- Với vị trí chuẩn, chỉ trình bày và đánh giá nhóm việc gợi ý theo ánh xạ của vị trí. Vị trí khác trình bày đủ 16 nhóm. Các nhóm ngoài ánh xạ ghi nhận theo quy ước hiện hành là không được giao. Nếu chưa cấu hình ánh xạ cho vị trí chuẩn, hiển thị thông báo cấu hình để người dùng liên hệ đầu mối. Quy tắc này thay FR-009 và các tiêu chí cũ về hiển thị đủ nhóm cho vị trí chuẩn.
- Mỗi phiếu giữ bản câu trả lời đã xác thực, mã phiếu, thời điểm, đợt, phiên bản và dấu nhận diện cấu hình tại lúc nộp. Quyết định thẩm tra tiếp tục lưu riêng kèm lịch sử. Phiếu cũ vẫn được đọc và xuất theo dữ liệu đã lưu.

## Quyền và đề xuất đào tạo

| Tác vụ | Cục CNTT | Trường | Đơn vị |
| --- | --- | --- | --- |
| Quản lý tài khoản | Danh sách, tạo, sửa, khóa, reset và SMTP | Chỉ tạo tài khoản Đơn vị trong tỉnh được giao | Đổi mật khẩu cá nhân theo luồng hiện có |
| Đề xuất | Xem, soạn, tải Word, duyệt | Xem, soạn, tải Word nháp, duyệt | Chỉ xem và tải bản đã duyệt thuộc tỉnh được giao |
| Báo cáo và căn cứ | Nội bộ, bản bảo vệ, dữ liệu gốc và lưu kỳ báo cáo | Bản bảo vệ theo quyền nghiệp vụ | Bản bảo vệ theo tỉnh được giao |

Một lần duyệt của Trường hoặc Cục là đủ. Lưu danh tính và thời điểm duyệt. Sửa bản đã duyệt đưa phiên bản sửa về nháp để duyệt lại. Tài liệu cũ có trạng thái `PUBLISHED` chỉ được công bố nếu có bằng chứng đã duyệt. Word tải trước khi duyệt có nhãn dự thảo.

## Bảo vệ và lưu kỳ báo cáo

- Dùng cùng bộ lọc và nguồn dữ liệu công bố trên màn hình và bản Excel. Với dữ liệu công bố cho Trường/Đơn vị, bảo vệ số đếm 1–4, tỷ lệ và ô liên quan có thể dùng để tính ngược. Áp dụng ngay cả với tài khoản demo. Cục vẫn có cách xem nội bộ.
- Đề xuất công bố cho Đơn vị chỉ gửi nội dung kế hoạch đào tạo. Số liệu nền, diễn giải Gap và dữ liệu chi tiết được đọc trong báo cáo B1–B6 qua quyền đã bảo vệ.
- Cục có thể lưu một kỳ báo cáo gồm tệp B1–B6, bộ lọc, thời điểm, phiên bản và danh sách mã phiếu đã dùng từ cùng một lần đọc dữ liệu. Kỳ đã lưu có thể tải lại, cách ly khỏi các quyết định thẩm tra về sau. Ghi nhật ký khi tạo và khi tải. Dữ liệu gốc và kỳ báo cáo nội bộ chỉ dành cho Cục.

## Chuẩn bị triển khai

- Cấu hình production lấy URL, khóa phiên và cấu hình MongoDB từ biến môi trường. Bản production không dùng khóa, tài khoản hay địa chỉ mặc định của demo. MongoDB ở mạng riêng, có xác thực.
- Lệnh khởi tạo nạp catalog đầy đủ và seed cấu hình cần thiết theo cách có thể chạy lại. Giữ dữ liệu đã chỉnh, mã liên kết hiện hành và tài khoản có sẵn. Báo mã lỗi khi thất bại. Cấp tài khoản quản trị đầu tiên từ biến môi trường.
- Xử lý các cảnh báo critical trong chuỗi MongoDB, chạy lại kiểm thử và kiểm tra build theo lockfile.

## Tác động và nghiệm thu

- Cơ sở dữ liệu bổ sung dấu nhận diện cấu hình, dữ liệu phiếu gốc, kỳ báo cáo và trạng thái duyệt có căn cứ. API cùng kiểm quyền và bộ lọc ở máy chủ.
- Giao diện Trường chỉ hiện thao tác tạo tài khoản. Đề xuất có nháp, duyệt và tải đúng quyền. Phân tích có lưu/tải kỳ báo cáo cho Cục.
- Kiểm thử đủ vị trí chuẩn, vị trí khác, tỉnh/xã/phiên bản không hợp lệ, tài khoản trong và ngoài phạm vi, một lần duyệt, xuất bảo vệ, tái tải kỳ đã lưu, seed lần đầu và chạy lặp.
