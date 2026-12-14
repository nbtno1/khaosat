# 28. Hiệu năng khi triển khai theo tỉnh

Ngày 13/12/2026 chủ nghiệp vụ duyệt H01–H08. Giữ Spec 25–27 về quyền, phiếu gốc, duyệt và tra cứu theo khóa nộp.

- H01. Chia hạn mức theo liên kết hợp lệ, tăng dung lượng cho mạng dùng chung. IP chỉ lấy từ proxy tin cậy. Mặc định đề xuất thử 1.200 lượt/phút cho một liên kết, 300 lượt/phút/IP khi bật proxy, cho phép điều chỉnh theo hạ tầng.
- H02. Gửi lại tối đa hai lần cho lỗi tạm thời, thông báo thời gian chờ, cùng nội dung và mã, dừng khi rời màn hình. Giữ thao tác thủ công sau giới hạn.
- H03–04. Thu hẹp trường truy vấn, dùng bộ nhớ đệm giới hạn theo phiên bản đã duyệt. Xem thử đọc trực tiếp. Vẫn kiểm tra trạng thái chiến dịch, xã, phiên bản, thẩm tra và chỉ mục duy nhất. Không thay dữ liệu lưu.
- H05–06. Chuẩn bị nhiều tiến trình với cùng bản dựng, khóa và MongoDB, giới hạn kết nối từng tiến trình.
- H07–08. Đo báo cáo trên 5.000, 10.000, 30.000 phiếu tích lũy. So sánh lại 100, 300, 500, 1.000 lượt và 1.000 lượt rải 120 giây, thử riêng một tỉnh, đối chiếu mã. Không mô phỏng 5.000 người gửi cùng lúc.
