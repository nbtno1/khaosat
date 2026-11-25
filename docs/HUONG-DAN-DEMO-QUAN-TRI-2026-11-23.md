# Demo quản trị Cục – Trường – Đơn vị

Mở **http://localhost:3001/login**. Đây là môi trường trình diễn riêng; cổng 3000 và dữ liệu gốc được giữ lại.

## Ba tài khoản tạm

| Nhóm | Tên đăng nhập | Mật khẩu demo | Phạm vi |
|---|---|---|---|
| Cục CNTT | `demo_cuc` | `Demo@2026` | Đủ 10 trang quản trị |
| Trường | `demo_truong` | `Demo@2026` | Tổng quan, đợt khảo sát, B1–B6, đề xuất đã duyệt và hướng dẫn; thẩm tra và chốt nghi trùng |
| Bắc Ninh | `demo_bacninh` | `Demo@2026` | Hai mục chính Tổng quan và B1–B6 của mã địa bàn 24; hướng dẫn trong Tổng quan |

Có thể bấm tên nhóm ở trang đăng nhập để điền thông tin, sau đó bấm **Đăng nhập hệ thống**. Đây là đăng nhập với tài khoản lưu trong MongoDB, không phải nút đổi vai trò giả ở trình duyệt. Đăng xuất trước khi đổi nhóm. Cookie của demo tách khỏi phiên trên cổng 3000.

Bắc Ninh sử dụng mã **24**, tên **Thành phố Bắc Ninh** đúng dữ liệu catalog hiện có trong repository. Đây không phải kết luận xác nhận pháp lý danh mục bên ngoài.

## Kịch bản trình diễn

1. **Cục:** mở Tổng quan, xem 10 menu, vào Tài khoản để thấy ba nhóm; mở danh mục, bộ câu hỏi, sổ đợt/QR, nghi trùng, phân tích, đề xuất và nhật ký. Các thao tác quản trị có kiểm tra quyền tại API.
2. **Trường:** có 6 menu; xem lịch đợt và tình hình nghi trùng, mở B1–B6 theo tỉnh; mở đề xuất đã duyệt và đọc qua mục lục 12 phần. Trường chốt từng phiếu trong hồ sơ nghi trùng. Cục có quyền sửa; xuất dữ liệu, cấu hình, Raw và nhật ký vẫn theo quyền hiện hành.
3. **Bắc Ninh:** có 2 menu nghiệp vụ. Tổng quan và phân tích chỉ nhận dữ liệu của mã 24. Yêu cầu API sang tỉnh khác bị từ chối.
4. **Bảo vệ quyền:** vào trực tiếp trang Tài khoản bằng Trường/đơn vị để thấy thông báo ngoài quyền. API kiểm tra độc lập, không dựa vào việc ẩn menu.
5. **Luồng QR:** trong Cục, lấy đường dẫn hiện hành từ sổ đợt/QR. Đổi token làm đường dẫn cũ không khả dụng; QR đơn, ZIP và Dashboard dùng token hiện hành. Phiếu cũ vẫn giữ nguyên. Không ghi nhớ URL pilot cũ sau khi đã đổi token.
6. **Thu hồi phiên:** Cục khóa/reset mật khẩu/đổi quyền hoặc địa bàn tài khoản thử; phiên cũ bị từ chối và cần đăng nhập lại.

Trường và đơn vị không có nút ghi chỉ để minh họa. Hướng dẫn điều chỉnh nội dung là liên hệ Cục; chưa giả lập gửi yêu cầu trực tuyến khi chưa có chức năng đó.

## Dữ liệu được dùng

- Database trình diễn: `khaosat_admin_demo_20261123`, MongoDB local.
- 164 phản hồi **tổng hợp giả lập**, gồm hai nhóm nghi trùng để trình diễn, hai địa bàn có dữ liệu để đối chiếu phạm vi; 34 tỉnh/thành, 3.321 xã theo catalog repo.
- Có bản nháp và bản đã duyệt minh họa; Trường chỉ thấy bản đã duyệt.
- Nhóm nhỏ, các ô bổ sung và chỉ số suy ra được xử lý tại máy chủ. Phản hồi chỉ xem chứa chuỗi hiển thị; không gửi kèm các trường số gốc đã ẩn.
- Dữ liệu này không phải kết quả khảo sát thật. Banner luôn ghi DEMO; tệp xuất do Cục tải được đánh dấu DEMO.
- Seed dùng `$setOnInsert`, không reset database, không ghi đè tài khoản/cấu hình đã có. Nếu tài khoản mẫu đã bị đổi nhóm/phạm vi, script dừng để người quản trị kiểm tra.
- Database kiểm thử ghi dữ liệu là `khaosat_admin_demo_20261123_tests`; không dùng database thật hoặc database trình diễn cho các bài kiểm thử ghi.

## Chạy lại bằng terminal PowerShell

Mã demo nằm trong worktree/nhánh riêng **feat/admin-three-groups-demo** từ main `64cb1b9`.

```powershell
cd "D:\KTNN\Đà Nẵng\Phiếu khảo sát\PM-aTrung\khaosat\output\worktrees\admin-three-groups-demo"

# Máy mới hoặc chưa có dependency:
npm ci

# Khởi tạo demo lần đầu; chạy lại không reset dữ liệu:
npm run demo:seed

# Bản trình diễn: build trước, rồi chạy cổng 3001:
npm run demo:build
npm run demo:start

# Khi cần phát triển mã nguồn:
# npm run demo:dev
```

Dừng tiến trình bằng **Ctrl+C** trước khi chuyển giữa dev và bản build. Cần Node 20+ và MongoDB local cổng 27017. Các lệnh demo tự đặt URI riêng, cờ demo và secret ngẫu nhiên được giữ trong `output/admin-demo/` (Git bỏ qua); không sửa `.env` gốc.

Cookie chỉ được phép chạy HTTP trong launcher demo local với đúng database demo. Cấu hình production thật vẫn dùng cookie Secure; không dùng tài khoản hoặc mật khẩu minh họa cho triển khai thật.

## Đã làm và phần còn lại

Đã thực hiện luồng ba nhóm, quyền máy chủ, phạm vi đơn vị, công bố số liệu cho nhóm chỉ xem, tài khoản minh họa, dữ liệu tách biệt và liên kết QR theo DB. Cục giữ các công cụ quản trị hiện có.

**Chưa triển khai toàn bộ 18 hạng mục của báo cáo đánh giá.** Phát hành catalog/schema bất biến, quản trị cơ quan/vị trí có cấu trúc, mapping/benchmark theo version, quy trình migration dữ liệu thật và cơ chế cấp phát/SSO/mật khẩu chính thức vẫn là các bước riêng. Engine khảo sát giữ 14 câu, 16 nhóm việc, 4 vai trò đánh giá và 5 hình thức học; không quảng cáo hỗ trợ cấu trúc mới tùy ý khi chưa có engine tương thích.

Các role cũ được giữ bản ghi, không tự chuyển SYSTEM_ADMIN thành Trường. Theo ma trận mới, quyền quản trị thuộc Cục; các role cũ còn góc nhìn báo cáo chỉ đọc cho đến khi Cục phân loại lại. Mô hình đơn vị trong demo là cấp tỉnh/thành; phân cấp cơ quan/xã hoặc phạm vi nhiều cấp cần đặc tả tiếp.

## Bằng chứng kiểm tra

- Build, typecheck và lint đạt. Lint còn 9 cảnh báo đã có.
- 13 bộ kiểm thử nghiệp vụ đạt, với 191 xác nhận trong bộ kiểm thử quyền demo.
- 237 kiểm tra trình duyệt/API đạt, 0 lỗi JavaScript. Đã kiểm tra 320, 375, 390, 768, 1366 và 1440px.
- 26 kiểm tra vận hành đạt, gồm tạo tài khoản từ đúng nguồn, thu hồi phiên khi đổi nhóm, đổi QR giữ phiếu cũ, mở đúng địa bàn và tải Excel có nhãn DEMO.
- Kiểm kê 52 phương thức API Admin có kiểm tra quyền. Seed lần hai giữ nguyên dữ liệu nghiệp vụ demo theo mã băm và đủ 3 tài khoản, 160 phiếu.
- Đối chiếu 117 file mã nguồn ở worktree gốc với ảnh chụp trước triển khai. Trong thời gian kiểm tra, cổng 3000 ghi nhận một lượt nộp phiếu thành công, khớp bản ghi mới và cập nhật bộ đếm của link tương ứng trong database gốc.
- [Kết quả tổng hợp](evidence/admin-demo/summary.json) · [Trình duyệt và API](evidence/admin-demo/qa.json) · [Thao tác vận hành](evidence/admin-demo/qr-export-checks.json) · [Đối chiếu dữ liệu](evidence/admin-demo/data-preservation.json).

Mã nguồn và dữ liệu gốc có đối chiếu SHA-256 riêng; các ảnh và báo cáo kiểm tra chỉ dùng dữ liệu demo. Chưa thay kiểm tra iPhone/Safari thật hoặc chứng nhận khả năng tiếp cận.

Ảnh từ phiên đã tải dữ liệu

- [Cục CNTT — Tổng quan](../../../playwright/admin-demo-20261123/cuc-dashboard.png)
- [Trường — Tổng quan](../../../playwright/admin-demo-20261123/truong-dashboard.png)
- [Trường — Đề xuất đã duyệt](../../../playwright/admin-demo-20261123/truong-approved-proposal.png)
- [Bắc Ninh — B1–B6 trên điện thoại](../../../playwright/admin-demo-20261123/bacninh-mobile.png)

Đọc [hướng dẫn luồng nghi trùng và giao diện mới](HUONG-DAN-RA-SOAT-NGHI-TRUNG-DEMO.md).
