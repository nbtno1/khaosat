# 18. Demo quản trị ba nhóm — phê duyệt 23/11/2026

## Phạm vi đã được duyệt

Người dùng chốt thực hiện theo báo cáo đánh giá quản trị, ưu tiên luồng trình diễn và ba tài khoản mẫu. Cách cấp phát tên đăng nhập/mật khẩu chính thức sẽ quyết định sau. Đây là thay đổi được yêu cầu, không nghiệm thu lại các task cũ.

| Nhóm | Mã | Màn hình và thao tác |
|---|---|---|
| Cục CNTT | TECHNICAL_ADMIN | Đầy đủ 10 trang, quản trị tài khoản, cấu hình, thẩm tra, đề xuất, xuất dữ liệu và nhật ký |
| Trường | SCHOOL_VIEWER | Chỉ đọc tổng quan, B1–B6 đã bảo vệ nhóm nhỏ, đề xuất APPROVED và hướng dẫn; không xem bản nháp, không ghi, không xuất, không xem Raw/nhật ký |
| Đơn vị | LOCAL_COORDINATOR | Chỉ đọc tổng quan, B1–B6 đã bảo vệ nhóm nhỏ của địa bàn được gán và hướng dẫn; không quản trị, không xuất, không đọc dữ liệu toàn quốc |

Các ô “chưa mặc định cấp/cần chốt” trong báo cáo chưa được mở thêm: không cấp export cho Trường/đơn vị, không cấp quản trị danh mục hoặc link. Không đổi 4 vai trò trong phiếu khảo sát. Nhóm Trường là role mới, không tự chuyển SYSTEM_ADMIN thành Trường. Các role/tài khoản cũ được giữ để tránh mất dữ liệu; việc chuyển đổi chính thức là bước riêng. Chỉ Cục cấp phát/quản lý tài khoản theo chính sách mới.

## Phạm vi dữ liệu demo

- Dùng database local riêng `khaosat_admin_demo_20261123`, tách khỏi database đang sử dụng. Chỉ seed khi URI đúng database này và máy local; không xóa/reset database.
- Bắc Ninh dùng mã/tên trong catalog của repository, ở cấp tỉnh/thành hiện được dữ liệu hỗ trợ. Cụm “thành phố Bắc Ninh” trong yêu cầu được hiểu là ví dụ địa phương, không tự thêm cấp hành chính mới.
- Ba tài khoản demo được tạo idempotent, không ghi đè mật khẩu/quyền tài khoản đã tồn tại. Mật khẩu tạm và số liệu minh họa được ghi rõ ở màn hình demo/tài liệu bàn giao. Chế độ demo là cấu hình rõ ràng, không fallback khi lỗi DB.
- Chưa thực hiện toàn bộ lộ trình cấu hình/version/migration trong báo cáo. Tỉnh/xã/câu hỏi giữ công cụ hiện có cho Cục; không công bố hỗ trợ thay cấu trúc tùy ý khi engine chưa tương thích.

## Tác động trước triển khai

- **Database:** thêm SCHOOL_VIEWER và sessionVersion có mặc định 0; không đổi/xóa phiếu, mã địa bàn hoặc dữ liệu cũ. Seed riêng schema/catalog/benchmark/link và phản hồi tổng hợp giả lập trong DB demo.
- **API:** guard bắt buộc cho mọi phương thức Admin; xác minh tài khoản còn hoạt động và version phiên từ DB; cưỡng chế scope trước truy vấn; DTO chỉ chứa số liệu được phép công bố, không giấu số gốc bằng CSS; đề xuất Trường chỉ APPROVED. Chặn export/quản trị/đổi scope trái phép. Không có tài khoản/secret dự phòng ngầm.
- **UI:** dùng chung policy cho menu/URL; ba góc nhìn, nhãn phạm vi rõ; chỉ đọc không có nút ghi; loading/lỗi đúng; không giả lập người dùng kỹ thuật khi phiên lỗi; giữ full-height và progressive rendering.
- **Test:** kiểm tra từng nhóm, ẩn danh, URL/API trực tiếp, POST/PUT/PATCH/DELETE, scope trống/ngoài phạm vi, dữ liệu đã suppression không còn trường số gốc, thu hồi phiên, seed lặp và bảo toàn DB gốc; typecheck/lint và các bộ test liên quan.

## Tiêu chí nghiệm thu TASK-026

1. Đăng nhập/đăng xuất ba tài khoản DB thật; 10/4/3 menu đúng nhóm, không có fallback quyền.
2. Mọi phương thức Admin đều có kiểm tra máy chủ; ẩn danh 401, sai quyền 403 trước bước ghi.
3. Bắc Ninh không đọc được tỉnh khác, toàn quốc hoặc scope rỗng; B1–B6 và tổng quan cùng scope.
4. Trường không đọc đề xuất nháp qua danh sách/ID; không truy cập Raw/export/quản trị/nhật ký.
5. Phản hồi hạn chế không chứa số gốc bị ẩn, tỷ lệ hoặc chỉ số suy ra từ ô bị ẩn. Giữ đúng Req/Self/Gap và dòng chưa thực hiện; không xếp hạng năng lực.
6. Khóa, reset mật khẩu, thay quyền/phạm vi làm phiên cũ không dùng tiếp được; DB lỗi không tạo đăng nhập dự phòng.
7. Database demo có nhãn rõ; seed chạy lại không ghi đè; database gốc và WIP của người dùng giữ nguyên.
8. Chạy typecheck, lint, test nghiệp vụ liên quan và browser kiểm tra chức năng/responsive; ghi bằng chứng trước khi đánh dấu hoàn thành.

## Bổ sung cho luồng QR và tương thích

- Các role cũ giữ nguyên bản ghi, không tự chuyển nhóm; quyền tác vụ quản trị theo chính sách mới chỉ thuộc Cục. Tài khoản cũ còn góc nhìn báo cáo chỉ đọc cho đến khi được Cục phân loại lại.
- QR phải đọc token hiện hành trong DB; SSR/validate-link dùng chung nguồn DB cho trạng thái link, đợt, schema đã duyệt và xã đang hoạt động. Không hồi sinh token pilot bằng fallback. Giữ engine 3.3, không tự mở cấu trúc mới chưa tương thích.
- Test dùng database local riêng có hậu tố _tests, seed chỉ cho phép tên này khi ADMIN_DEMO_TEST=true. Không chạy bộ test ghi dữ liệu trên database gốc hay database trình diễn.
