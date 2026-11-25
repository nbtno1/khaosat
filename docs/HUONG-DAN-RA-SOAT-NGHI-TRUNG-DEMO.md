# Trường, Đơn vị và rà soát phiếu nghi trùng

Mở [bản demo](http://localhost:3001/login). Bấm tên nhóm trên trang đăng nhập, sau đó bấm **Đăng nhập hệ thống**.

| Nhóm | Mục nghiệp vụ |
|---|---|
| Trường | Sáu mục đầu giống Cục. **Tổng quan & Tiến độ**, **Đợt khảo sát & Mã QR**, **Rà soát nghi trùng**, **Phân tích 6 Bảng**, **Đề xuất đào tạo**, **Danh mục Tỉnh, Xã**. Mở **Rà soát nghi trùng** để đối chiếu và chốt từng phiếu. |
| Đơn vị · Bắc Ninh | Tổng quan và Phân tích B1–B6. Hướng dẫn ở liên kết **Cách đọc kết quả** trong Tổng quan |
| Cục | Đối chiếu, kiểm tra lịch sử và sửa quyết định đã chốt khi cần |

## Cách trình diễn

1. Ở Trường, tìm “Bắc Ninh” trong Tổng quan rồi chọn **Xem B1–B6** ở dòng địa phương. Địa bàn và bảng đang xem được ghi trên URL. Mục Đợt khảo sát cho xem tên, thời gian, phiên bản bộ phiếu và tình trạng mở/đóng.
2. Ở Trường, mở **Rà soát nghi trùng → Hồ sơ cần thẩm tra**. Mở nhóm có đủ phiếu. Chọn **Tính phiếu này** hoặc **Loại khỏi tổng hợp**, ghi căn cứ rồi bấm **Chốt quyết định**. Kết quả áp dụng ngay vào tổng hợp. Trường đọc lại được lịch sử.
3. Ở Cục, mở cùng nhóm và bấm **So sánh chi tiết**. Mở **Lịch sử quyết định** để xem lần chốt của Trường. Khi cần sửa, bấm **Sửa thành tính** hoặc **Sửa thành loại**, nhập lý do mới. Lịch sử giữ cả hai mốc. Phiếu loại vẫn lưu trong DB và ghi nhận tại B1, không tính vào B2–B6.
4. Ở Bắc Ninh, xem số tiếp nhận, hợp lệ, chỉ tiêu và số phiếu chờ. Mở B1–B6. Khi dùng điện thoại, chỉ số B3 hiện theo thẻ. Bấm **Phân bố tự đánh giá và Gap** để xem thêm.

## Hệ thống đánh dấu dựa trên gì

Hai phiếu phải thuộc cùng đợt và giống cả bốn dấu hiệu: xã/phường, cơ quan, vị trí việc làm và toàn bộ 16 trạng thái nhóm công việc của Câu 6. Các câu trả lời khác có thể khác nhau. Gửi gần giờ nhau hoặc nộp sau không tự chứng minh phiếu trùng. Cờ nghi trùng cho biết cần xác minh, chưa đủ để quy hai phiếu về cùng một người.

| Kết quả xác minh | Xử lý đề xuất |
|---|---|
| Hai người khác nhau | Tính riêng hai phiếu đủ điều kiện |
| Một người nộp lại, xác định được bản chính thức | Tính bản chính thức, loại bản kia khỏi tổng hợp, ghi lý do |
| Chưa đủ căn cứ hoặc chưa rõ bản chính thức | Giữ chờ rà soát và chuyển xác minh |

Phiếu đầu có thể đang được tính vì lúc nộp chưa có phiếu tương tự. Phiếu đến sau được đưa vào hàng chờ. Khi đọc nhóm, cần so cả phiếu nộp trước. Một số bản ghi minh họa hiện chỉ có một phiếu trong nhóm, vì vậy giao diện yêu cầu đủ phiếu đối chiếu trước khi quyết định.

## Có nên giao rà soát cho đơn vị?

Đơn vị tiếp tục xem thống kê trong địa bàn. Nếu sau này giao đơn vị xác minh, đơn vị phản hồi căn cứ trong phạm vi được giao. Trường thẩm tra và quyết định tính hay loại. Cục kiểm tra và có thể sửa quyết định với lý do.

Demo có hai nhóm Bắc Ninh được bổ sung từ số liệu minh họa. Một nhóm dành cho người dùng tự thử; nhóm còn lại dùng để kiểm chứng lịch sử chốt và sửa. Quy trình gửi yêu cầu xác minh cho đơn vị chưa được bật.

Mở mục **Nghi trùng là gì? Xem ví dụ** để xem các tình huống giả lập. Kết quả chốt chỉ được lưu khi thao tác và xác nhận trong hồ sơ.
