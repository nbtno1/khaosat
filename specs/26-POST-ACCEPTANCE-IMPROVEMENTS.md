# 26. Các đề xuất sau nghiệm thu đã chốt

Ngày 13/12/2026, chủ nghiệp vụ chốt các đề xuất P1 L05–L08 và UI-01–UI-16 trong báo cáo nghiệm thu. Các quy tắc vị trí, phân quyền, nhóm nhỏ và duyệt đề xuất vẫn theo Spec 25.

## Quy tắc triển khai

- Trang đăng nhập chỉ đưa dữ liệu điền nhanh Cục, Trường và Bắc Ninh xuống trình duyệt khi máy chủ nhận diện DB demo tách biệt. Bản production hiển thị form đăng nhập. Focus chuyển tới thông báo lỗi của form. Thông báo phiên hết hạn xuất hiện khi người đã đăng nhập được chuyển về trang đăng nhập.
- Một lượt gửi phiếu có khóa yêu cầu ổn định qua các lần thử lại. Lượt nộp mới có khóa khác và vẫn chịu quy tắc thẩm tra nghi trùng. Báo cáo tiến độ tính số nhận từ phiếu đã lưu.
- Trường sinh đề xuất từ số liệu công bố được phép xem. Chỉ số ẩn có trạng thái riêng với số 0. Word giữ tiêu đề hành chính chuẩn và thêm tên đề xuất do người lập đặt. Căn cứ ghi mốc dữ liệu lúc sinh đề xuất.
- Vận hành thật trả lỗi khi đọc hoặc ghi DB thất bại. Mẫu minh họa được nạp riêng. Giữ tương thích với bản ghi lịch sử và cơ chế lưu kỳ báo cáo của Spec 25.
- Màn đợt khảo sát dùng cùng quy tắc kiểm tra hiệu lực với trang khảo sát, ghi giờ Việt Nam. Link và QR dùng cùng URL công bố. Đổi mã chỉ tác động liên kết hiện hành và có nhật ký.
- UI theo từng màn bám 16 mục nghiệm thu. Trên điện thoại ưu tiên vùng đọc của B1–B6. Biểu mẫu dài đưa focus về trường thiếu hoặc điểm mở tại chỗ.

## Nghiệm thu

- Kiểm tra độc lập trang đăng nhập demo và production.
- Kiểm tra gửi lại phiếu, đề xuất Bắc Ninh từ báo cáo công bố, Word nháp và Word đã duyệt, lịch tương lai và địa chỉ QR.
- Lặp lại các ca phân quyền, bảo vệ nhóm nhỏ, tệp đã lưu và kiểm tra điện thoại trên phần thay đổi.
