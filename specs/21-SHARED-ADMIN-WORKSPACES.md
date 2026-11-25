# 21. Giao diện dùng chung cho Cục, Trường và Đơn vị

Yêu cầu ngày 24/11/2026 thay cách trình bày theo Spec 19. Trường dùng đúng sáu mục đầu của Cục, với tên, biểu tượng, thứ tự và route giống nhau. Đơn vị dùng hai mục Tổng quan và Phân tích 6 Bảng cùng khung với Cục, dữ liệu khóa theo địa bàn. Hướng dẫn mở từ nội dung khi cần.

| Mục | Giao diện dùng chung | Chênh lệch do quyền |
|---|---|---|
| Tổng quan & Tiến độ | Cùng tiêu đề, KPI, bộ lọc, bảng và chế độ biểu đồ | Trường chỉ đọc. Đơn vị chỉ xem phạm vi đã gán. Chỉ dùng chuỗi/giá trị đã công bố để hiển thị cho vai trò giới hạn. |
| Đợt khảo sát & Mã QR | Cùng sổ chương trình và bảng | Trường đọc lịch đợt và danh sách tỉnh tham gia của đợt đã mở/đóng. Link, QR, mã bảo mật, sao chép, tải và chỉnh trạng thái thuộc Cục. |
| Rà soát nghi trùng | Cùng bàn rà soát, bộ lọc, thẻ nhóm, đối chiếu và hộp thoại | Trường nhận hồ sơ tối thiểu và chốt; Cục xem chi tiết và sửa. Theo Spec 20. |
| Phân tích 6 Bảng | Cùng header, tab, bảng desktop, thẻ mobile và progressive rendering | Bản công bố đã bảo vệ cho Trường/Đơn vị. Cục có tùy chọn bản nội bộ và xuất theo quyền. |
| Đề xuất đào tạo | Cùng danh sách và mẫu văn bản 12 mục | Trường đọc bản đã duyệt. Soạn, lưu, xóa, duyệt và xuất theo quyền Cục. |
| Danh mục Tỉnh, Xã | Cùng KPI, tab Tỉnh/Xã, lọc và bảng | Trường tra cứu. Chỉnh sửa, đồng bộ và xuất thuộc Cục. |

API đọc mới chỉ trả dữ kiện được phép công bố. API ghi vẫn kiểm quyền phía máy chủ; không mở quyền bằng việc dùng chung component. Không chuyển kết quả nhóm nhỏ thành số 0. Phần chart chỉ lấy giá trị đủ điều kiện hiển thị. Không đổi DB và tài khoản.

Nghiệm thu bằng hai phiên Cục/Trường so menu và sáu nội dung, kèm Đơn vị so Tổng quan/B1–B6. Thử các quyền đọc/ghi tương ứng, kiểm tra mobile, typecheck, lint và build.
