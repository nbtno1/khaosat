# 27. Chuẩn bị vận hành, bước 2

Chủ nghiệp vụ duyệt ngày 13/12/2026. Thay luồng gửi mật khẩu cũ. Giữ nguyên 3 lựa chọn đăng nhập nhanh trong DB demo và ma trận quyền Spec 25–26.

- D03.1–2. Tài khoản mới chờ kích hoạt. Cục, Trường tạo theo phạm vi đã có. Chỉ Cục gửi lại lời mời (24 giờ) hoặc hỗ trợ đặt lại mật khẩu (15 phút). Người dùng tự yêu cầu đặt lại theo email. Liên kết dùng một lần, thay thế liên kết cũ, không thay mật khẩu khi chỉ yêu cầu. Tăng phiên khi hoàn tất.
- D03.3–4. Giới hạn đăng nhập, yêu cầu mail và nộp phiếu. SMTP xác minh chứng chỉ, bí mật riêng, URL công bố cố định. Lưu yêu cầu gửi cùng tài khoản, tự thử lại, có trạng thái và gửi thử. Demo tách biệt, chỉ thử bằng dữ liệu giả.
- D04 và D07. Dựng từ lockfile và font nội bộ. Rà lại thư viện production và kiểm thử tương thích. Giữ stack đã duyệt.
- D05. Phân biệt tiến trình và khả năng nhận yêu cầu. Giám sát DB, lỗi gửi thư, ghi phiếu và audit. Sao lưu định kỳ toàn DB gồm GridFS, khôi phục vào DB trống riêng và đối soát.
- D06. Xử lý 11 cảnh báo, tách tác vụ dài, chuẩn hóa dữ liệu đầu vào và lỗi API.
- Tác động. User bổ sung trạng thái chờ, thông tin liên kết và lịch gửi riêng tư. Bộ đếm giới hạn tự hết hạn. Cập nhật giao diện đăng nhập, người dùng và cấu hình thư. Kiểm thử gửi lại, hết hạn, đồng thời, thu hồi phiên, quyền, phục hồi và hồi quy trên dữ liệu giả. Chưa triển khai máy chủ thật.
