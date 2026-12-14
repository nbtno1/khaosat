# Bật email tự động cho hệ thống khảo sát

## Thông tin cần xin từ Cục

Hệ thống cần **một hộp thư gửi chung**. Trường và Đơn vị chỉ cần email nhận thư. Có thể dùng nội dung dưới đây khi đề nghị bộ phận quản lý thư điện tử hỗ trợ.

> Đề nghị cấp hộp thư gửi phục vụ hệ thống khảo sát, tên máy chủ SMTP, cổng và chế độ mã hóa, tài khoản có quyền SMTP AUTH LOGIN bằng địa chỉ email, cách nhận mật khẩu ứng dụng qua kênh bảo mật, hạn mức gửi và yêu cầu cho phép IP máy chủ. Xin xác nhận có thể gửi thư đến địa chỉ của các đơn vị tham gia.

Nếu đơn vị chỉ cho phép OAuth2 hoặc relay xác thực theo IP, cần tích hợp cơ chế đó trước khi dùng. Không gửi mật khẩu vào cuộc trò chuyện, văn bản bàn giao hoặc Git.

## Cách 1 · Cục cấu hình trên giao diện

1. Kỹ thuật đặt `APP_PUBLIC_URL` bằng địa chỉ HTTPS của ứng dụng. Đặt `SMTP_ENCRYPTION_KEY` bằng một khóa ngẫu nhiên riêng, ví dụ tạo bằng `openssl rand -hex 32`. Để trống `SMTP_USER`, `SMTP_PASS` trên máy chủ. Khởi động lại ứng dụng sau khi đổi biến môi trường.
2. Đăng nhập **Cục CNTT**, vào **Tài khoản → Cấu hình email**. Khi đã cấu hình, nút mang tên **Email đã cấu hình**.
3. Thay máy chủ gợi ý bằng tên máy chủ thực tế, nhập cổng, hộp thư gửi, tên hiển thị và mật khẩu SMTP do bộ phận thư điện tử cấp. Cổng 465 dùng TLS trực tiếp, 587 dùng STARTTLS. Nếu thay máy chủ, cổng hoặc hộp thư gửi, nhập lại mật khẩu.
4. Điền **Email nhận thư thử** thuộc quyền quản lý của Cục. Bấm **Lưu và gửi thử**. Cấu hình có hiệu lực ngay khi lưu, bao gồm thư đang chờ. Chỉ bấm lưu chưa xác nhận được việc chuyển thư.
5. Kiểm tra hộp thư đến, thư rác, tên và địa chỉ người gửi. Tạo một tài khoản kiểm thử, mở liên kết và đặt mật khẩu. Kiểm tra mục **Quên mật khẩu** trước khi cấp hàng loạt.

Khóa SMTP riêng dùng để mã hóa mật khẩu trong MongoDB. Khi nâng cấp từ phiên bản cũ dùng khóa phiên, hoặc thay khóa mã hóa, nhập lại mật khẩu SMTP và gửi thử. Giữ khóa trong kho bí mật của Cục. Chứng chỉ máy chủ luôn được kiểm tra. Nếu dùng CA nội bộ, kỹ thuật cần cấu hình chuỗi CA được tin cậy cho Node.

## Cách 2 · Kỹ thuật cấp cấu hình trên máy chủ

Các giá trị dưới đây chỉ minh họa. Hệ thống ưu tiên cấu hình máy chủ. Khi đó màn hình của Cục chỉ cho gửi thử.

```dotenv
APP_PUBLIC_URL=https://khaosat.example.invalid
SMTP_HOST=smtp.example.invalid
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=khaosat@example.invalid
SMTP_FROM_NAME="Hệ thống khảo sát"
SMTP_PASS=
```

Điền bí mật thật tại máy chủ. Với cổng 587, `SMTP_SECURE=false` vẫn bắt buộc STARTTLS trước xác thực. Với cổng 465, đặt `SMTP_SECURE=true`. Máy chủ ứng dụng cần kết nối đi được tới dịch vụ SMTP.

## Khi sử dụng

- Thư mời có tên đăng nhập và liên kết 24 giờ. Người nhận tự đặt mật khẩu. Chỉ mở thư chưa tiêu thụ liên kết.
- Quên mật khẩu dùng email đã đăng ký và liên kết 15 phút. Mật khẩu hiện tại còn hiệu lực đến khi lưu mật khẩu mới. Khi đó các phiên cũ bị thu hồi.
- Cục bấm biểu tượng chìa khóa ở dòng tài khoản để gửi lại. Liên kết mới thay thế liên kết cũ. Kiểm tra địa chỉ nhận, trạng thái mở khóa và bấm Làm mới để xem trạng thái thư.
- Ứng dụng đang chạy kiểm tra hàng chờ mỗi 10 giây. Sau lỗi, thử lại sau khoảng 30, 90 và 240 giây. Hạn dùng tính từ lúc tạo yêu cầu. Sau khi sửa SMTP, gửi lại nếu thư báo lỗi hoặc hết hạn.
- Địa chỉ localhost trong thư demo chỉ sử dụng được trên máy chạy ứng dụng. Dùng hộp thư thử riêng cho demo.

Tham khảo [hướng dẫn đặt lại mật khẩu của OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
