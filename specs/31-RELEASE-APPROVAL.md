# 31. Quyết định 13/12/2026 • Windows Server

Đã chốt A01–A06, B01–B10 và C01–C03. Không tự sửa dữ liệu đã nạp. Thay luồng khởi tạo, quản lý đợt, QR, chỉ tiêu, phục hồi mã gửi và lưu kỳ. Tương thích dữ liệu lịch sử. Thử DB tách riêng. Chưa cài lên máy thật.

## A01 Đồng bộ danh mục tỉnh, xã và QR
Chọn một danh mục đã được Cục xác nhận. Sinh đợt và liên kết từ đó. Nếu từng nạp DB, lập phương án chuyển đổi có đối soát, giữ phiếu cũ. Chạy lại seed đơn thuần không sửa bản ghi đã có.

Kiểm tra: Đối chiếu tất cả mã, tên, xã và tỉnh được giao. Không còn liên kết sai địa bàn, chạy khởi tạo lần hai không làm thay đổi dữ liệu.

## A02 Cho Cục mở được đợt nháp
Cho Cục nhìn thấy nháp và chọn mọi đợt được quản lý. Giữ ẩn nháp với Trường và Đơn vị. Hiển thị Nháp riêng, tách Lưu lịch và Mở đợt, xác nhận trước khi nhận phiếu.

Kiểm tra: Từ DB trống, Cục lưu nháp, mở, đóng và chọn lại đợt bằng giao diện. Lưu lịch không tự mở.

## A03 Chỉ mở đúng các tỉnh được chọn
Khởi tạo liên kết chính thức ở trạng thái tạm dừng, bỏ cờ thử, cho Cục chọn tỉnh và xem danh sách sẽ mở. Không đổi các liên kết demo.

Kiểm tra: Mở thử một tỉnh. Tỉnh đó gửi được. Các tỉnh còn lại không nhận phiếu qua cả trang và API.

## A04 Bỏ lịch và nhãn đợt mẫu khỏi bản thật
Nhập mã, tên, bộ phiếu đã duyệt và lịch theo giờ Việt Nam khi tạo đợt. Không tự gán nhãn 2026 cho hồ sơ thiếu thông tin. Đợt cũ giữ nguyên.

Kiểm tra: Thử một đợt năm khác, kiểm tra trước, đúng và sau giờ đóng. Màn hình, QR, Word và Excel cùng đợt.

## A05 Xuất đúng bộ QR theo đợt và tỉnh
Bắt buộc chọn đợt, hiển thị danh sách tỉnh trước khi tải, gắn mã đợt vào tên tệp. Tách QR chuẩn bị phát hành khỏi QR đang hiệu lực.

Kiểm tra: Với hai đợt cùng có một tỉnh, ZIP của từng đợt chỉ có QR đúng đợt, quét ra đúng địa bàn và tên miền.

## A06 Khóa bản phát hành có thể dựng lại
Rà soát thay đổi, lập bản phát hành riêng từ mã được duyệt và lockfile. Ghi mã bản dựng, danh mục tệp, mã băm. Tách bộ demo và bộ vận hành.

Kiểm tra: Dựng sạch từ bản giao, nạp DB trắng, đăng nhập Cục, xác nhận không có ba nút nhanh trên bản thật. Giữ ba nút trên demo.

## B01 Kiểm tra máy trước khi cài dịch vụ
Thêm kiểm tra trước cài, kiểm soát bản WinSW được cấp và xác nhận /api/health sau cài. Ghi lỗi gọn kèm bước xử lý.

Kiểm tra: Thử thiếu cấu hình, cổng bận và DB chưa sẵn sàng. Khởi động lại máy, dịch vụ tự chạy và nhận yêu cầu.

## B02 Quay lại bản cũ có kiểm chứng
Ghi tệp chọn phiên bản an toàn, kiểm tra đủ gói, tương thích cấu hình và DB, kiểm tra mã bản dựng, trang đăng nhập và tệp tĩnh. Có hướng dẫn cứu hộ khi tự quay lại thất bại.

Kiểm tra: Diễn tập chuyển v1 sang v2, v2 lỗi và trở lại v1. Kiểm tra dữ liệu, phiên, QR và tải tệp.

## B03 Giữ lịch sao lưu khi nâng cấp
Dùng công cụ sao lưu ổn định tách khỏi bản phát hành hoặc cập nhật tác vụ có kiểm tra sau chuyển bản. Bổ sung chạy bù và ghi nhận lần chạy gần nhất.

Kiểm tra: Sau nâng cấp và quay lại, sao lưu vẫn tạo cặp manifest và tệp mã hóa đọc được.

## B04 Diễn tập phục hồi và chốt mức mất dữ liệu
Chốt mức tạm đề xuất mất tối đa 24 giờ, phục hồi trong 4 giờ, lưu 30 ngày. Bổ sung cửa sổ nhất quán khi sao lưu, bản sao ngoài máy, quản lý khóa và cảnh báo quá 25 giờ.

Kiểm tra: Phục hồi DB trống cô lập, đối chiếu phiếu gốc, chỉ mục, người dùng, lịch sử duyệt và tệp kỳ. Ghi thời gian thực tế.

## B05 Phân quyền dịch vụ và sao lưu
Đề nghị tách tài khoản vận hành APP và sao lưu, lập bảng quyền với app.env, backup.env, thư mục tạm, log, dữ liệu và kho ngoài máy.

Kiểm tra: Kiểm tra quyền theo từng tài khoản, chạy thử không cần đăng nhập quản trị tương tác.

## B06 Nghiệm thu IIS và kết nối APP–DB
Kiểm tra DNS, HTTPS, Host, giờ hệ thống, TLS tới DB, URL công bố và chính sách IP chung. Giữ TRUST_PROXY=false cho tới khi xác minh proxy.

Kiểm tra: Từ mạng ngoài thử đăng nhập, QR, lưu phiếu, tải Word/Excel/ZIP và mở liên kết thư. Thử một cơ quan dùng chung IP.

## B07 Gửi thư thật và giám sát hàng chờ
Xác nhận phương thức SMTP được phép, khả năng gửi theo đợt, người nhận cảnh báo và cách xử lý thư lỗi.

Kiểm tra: Thử thư kích hoạt 24 giờ, khôi phục 15 phút, hết hạn, gửi lại và khôi phục sau gián đoạn. Xác nhận thư thực nhận.

## B08 Hạn chế gửi trùng sau khi mạng chập chờn
Đối chiếu mã với dấu nội dung khi gửi lại. Có thông báo phục hồi trạng thái sau tải lại, tránh lưu câu trả lời nhạy cảm lâu trên máy dùng chung.

Kiểm tra: Giả lập đã lưu nhưng mất phản hồi. Gửi lại cùng nội dung trả mã cũ. Nếu nội dung đổi, người dùng được báo rõ.

## B09 Đo tải thật theo từng tỉnh
Thử qua IIS từ máy khác, 10–25–50–100 lượt dồn, rải theo thời gian và kèm xuất Excel. Thử 1, 2, 4 tiến trình. Giữ tiêu chí cũ khi chưa được duyệt thay đổi.

Kiểm tra: Ghi tỷ lệ đạt 500 ms, P95, tối đa, số lỗi và đối soát phiếu. B1–B6 một tỉnh ≤ 1,5 giây, Excel ≤ 5 giây.

## B10 Chạy lại nghiệm thu ba vai trò trên DB trắng
Tạo Cục đầu tiên, cấp Trường rồi Đơn vị, kiểm tra phân quyền, ẩn nhóm 1–4, phiếu gốc, thẩm tra và đề xuất một lần duyệt.

Kiểm tra: Trường chỉ tạo Đơn vị trong địa bàn. Đơn vị chỉ thấy bản đã duyệt thuộc tỉnh. Màn hình và tệp tải khớp. Kiểm tra mobile, mạng chậm, vị trí chuẩn và vị trí khác đủ 16 nhóm.

## C01 Quản lý chỉ tiêu từng tỉnh theo đợt
Nhập chỉ tiêu theo kế hoạch từng tỉnh. Khi chưa giao, hiện số đã nhận và ghi Chưa giao chỉ tiêu.

Kiểm tra: Thử hai tỉnh có chỉ tiêu khác nhau và một tỉnh chưa giao. Tổng số và tỷ lệ khớp.

## C02 Tra cứu kỳ báo cáo cũ
Bổ sung phân trang, lọc theo đợt và ngày, hiển thị người tạo và mã đối chiếu.

Kiểm tra: Có thể tìm và tải kỳ thứ 101 theo đúng quyền.

## C03 Chốt phương án khi một máy dừng
Đề xuất chấp nhận gián đoạn có lịch khi thí điểm. Nếu cần phục vụ liên tục, đánh giá APP dự phòng và DB có dự phòng trước mở rộng.

Kiểm tra: Có người trực, kênh thông báo, quy trình tạm dừng và mở lại liên kết, thời gian phục hồi được duyệt.