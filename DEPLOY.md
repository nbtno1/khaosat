# Triển khai Windows Server 2022

Phương án chính là hai máy APP và DB. Mở [hướng dẫn Windows](scripts/windows/index.html). Tài liệu Docker và Linux bên dưới là phương án tham khảo.

# Triển khai KHAOSAT

Cần Docker Engine chạy container Linux hoặc Node 22 LTS và một MongoDB có xác thực. Bản demo local tiếp tục dùng các lệnh demo và dữ liệu minh họa riêng.

## Chuẩn bị cấu hình

1. Sao chép `.env.production.example` thành `.env.production`. Điền URL HTTPS mà người dùng sẽ truy cập và sinh khóa phiên ngẫu nhiên, ví dụ bằng `openssl rand -hex 32`.
2. Tạo hai tài khoản MongoDB. Tài khoản quản trị chỉ dùng để thiết lập MongoDB. Tài khoản ứng dụng có quyền `readWrite` trên cơ sở dữ liệu KHAOSAT. URL-encode thông tin xác thực khi ghép URI.
3. Điền ba biến `BOOTSTRAP_ADMIN_*` để tạo tài khoản Cục đầu tiên. Mật khẩu ban đầu dài ít nhất 16 ký tự và tối đa 72 byte. Lệnh seed giữ tài khoản đang dùng, kể cả mật khẩu và quyền.
4. Cấu hình reverse proxy HTTPS chuyển tiếp `Host`, `X-Forwarded-Host` và `X-Forwarded-Proto`. Với Compose, app nghe trên loopback của máy chủ và MongoDB chỉ tham gia mạng riêng. Proxy phải đặt trên máy chủ hoặc có đường kết nối riêng đến dịch vụ app.

## Với Docker Compose

```bash
docker compose --env-file .env.production config --quiet
docker compose --env-file .env.production run --rm bootstrap
docker compose --env-file .env.production up -d --build app
```

MongoDB tạo người dùng ứng dụng khi volume được khởi tạo lần đầu. Nếu dùng lại volume đã có từ bản cũ, tạo hoặc cập nhật người dùng MongoDB bằng thao tác quản trị riêng trước khi chạy bootstrap. Giữ volume hiện có khi nâng cấp.

Quy trình seed tạo bộ phiếu, benchmark, ánh xạ vị trí, 34 tỉnh, 3.321 xã và tài khoản Cục. Sau khi kiểm tra danh mục, ngày mở và link QR trên máy chủ, Cục tạo nháp và chọn tỉnh trước khi mở đợt. Khi seed đạt có thể bỏ biến mật khẩu quản trị ban đầu khỏi file môi trường.

## Với Node và MongoDB riêng

```bash
npm ci
node --env-file=.env.production --import tsx scripts/seed.ts
npm run build
cp -R public .next/standalone/
cp -R .next/static .next/standalone/.next/
cd .next/standalone
node --env-file=../../.env.production server.js
```

Cấu hình `MONGODB_URI` theo máy chủ thực tế. Nếu nền tảng đã cấp các biến môi trường cho tiến trình, có thể chạy `npm run db:seed` và khởi động `node server.js` trực tiếp.

## Nghiệm thu

Kiểm tra `/api/health`, đăng nhập ba vai trò, link QR theo đúng tỉnh, hạn nhận phiếu, quyền công bố và lưu/tải lại kỳ báo cáo. Chạy một lượt khôi phục backup ở môi trường tách biệt trước khi đưa dữ liệu thật vào vận hành. Kiểm tra `npm audit --omit=dev` với lockfile của bản phát hành.

## Gửi thư, giới hạn yêu cầu và đóng gói

Xem [hướng dẫn cấu hình SMTP](docs/CAU-HINH-EMAIL.md). Tách khóa phiên, khóa SMTP, khóa sao lưu. Khi nâng cấp cần nhập lại mật khẩu SMTP trên giao diện nếu đã lưu bằng khóa phiên trước đó. Duy trì tiến trình Node để xử lý thư chờ.

- Bộ đếm lưu khóa băm trong MongoDB, tự hết hạn. Tối đa 10 lượt đăng nhập mỗi tên trong cửa sổ 15 phút, xóa bộ đếm tên khi thành công. Mỗi địa chỉ có 3 yêu cầu quên mật khẩu trong 15 phút. Cục hỗ trợ tối đa 5 lần mỗi tài khoản trong 15 phút.
- Chỉ bật TRUST_PROXY=true nếu proxy ghi đè X-Real-IP bằng IP đã xác minh và app chỉ nhận kết nối từ proxy. Đăng nhập giới hạn 60 lần/phút/IP hoặc 300 lần chung. Với nộp phiếu, xem mục bên dưới.
- Node 22, npm ci theo lockfile. Font Be Vietnam Pro lấy từ Fontsource lúc cài, build dùng tệp tại chỗ. Giữ giấy phép font khi phân phối. Chạy npm run lint, npm run typecheck, npm run build và npm audit --omit=dev. Gắn nhãn ảnh theo mã commit đã kiểm thử, ghi lại digest và lưu ảnh trước đó. Để quay lui, dừng ghi, xác nhận DB tương thích, chạy lại ảnh theo digest, kiểm tra health và ba vai trò trước khi mở lại.

## Theo dõi và phục hồi

- Kiểm tra /api/health/live cho tiến trình và /api/health cho DB. Phản hồi 503 có mã đối chiếu log. Thu log JSON từ stderr. Đề nghị cảnh báo khi ba lần liên tiếp cách nhau 30 giây không sẵn sàng, có audit.failed, survey.failed, survey.reconcile, email.failed, email.expired, email.worker, backup.failed hoặc không có backup.ok sau 25 giờ. Cục gắn kênh nhận cảnh báo khi có hạ tầng.
- Cài Node 22, MongoDB Database Tools và phụ thuộc theo lockfile trên máy có kết nối riêng tới DB. Với Compose, tên máy mongodb chỉ dùng được trong mạng database. Chạy tác vụ trong mạng đó hoặc cấu hình kết nối riêng. Không mở công khai cổng DB.
- Tạo /etc/khaosat/backup.env chỉ tài khoản vận hành đọc được. Đặt MONGODB_URI có tên DB, BACKUP_DIR trỏ kho bên ngoài mã nguồn và BACKUP_KEY riêng bằng 64 ký tự hex ngẫu nhiên. Nếu cần, đặt MONGO_TOOLS_DIR trỏ thư mục mongodump, mongorestore. Dùng ổ tạm bảo vệ quyền truy cập và đủ chỗ cho dump nén. Thiết lập kho có vòng đời 30 ngày và bản sao ngoài máy chủ.
- Thử **node --env-file=/etc/khaosat/backup.env scripts/snapshot.cjs backup** từ thư mục dự án. Bảo quản cả tệp .enc và .json cùng tên. Cất khóa tách khỏi kho sao lưu, giữ khóa cũ để đọc các kỳ trước. Trên Linux systemd, điều chỉnh User, WorkingDirectory và đường dẫn Node trong scripts/systemd. Chép cả hai tệp vào /etc/systemd/system, chạy **systemctl daemon-reload** và **systemctl enable --now khaosat-backup.timer**. Kiểm tra **systemctl list-timers khaosat-backup.timer** và nhật ký service.
- Lịch mẫu 02 giờ Việt Nam hằng ngày. Đề xuất giới hạn mất dữ liệu 24 giờ và phục hồi trong 4 giờ, cần xác nhận theo quy mô thực tế. Với DB độc lập, chọn cửa sổ tạm dừng ghi trong lúc dump để bảo đảm tính nhất quán giữa nhiều bảng và GridFS. Khi cần ghi liên tục, dùng snapshot nhất quán của hạ tầng hoặc quy trình sao lưu replica set phù hợp. Tham khảo [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/) và [mongorestore](https://www.mongodb.com/docs/database-tools/mongorestore/).
- Phục hồi trên máy cô lập với RESTORE_URI trỏ DB **trống**, tên bắt đầu bằng khaosat_restore_, có authSource phù hợp. Dùng BACKUP_KEY và BACKUP_DIR của kỳ cần phục hồi. Chạy **node --env-file=/etc/khaosat/restore.env scripts/snapshot.cjs restore TEN_MANIFEST.json**. Công cụ xác thực AES-256-GCM trước khi nhập và từ chối đích đã có dữ liệu. Đối chiếu danh mục, số phiếu, chỉ mục, tài khoản và mã băm tệp kỳ báo cáo. Tách mạng gửi thư trước khi mở bản phục hồi, rà lại thư chờ và thu hồi phiên trước khi chuyển vận hành.

## Chạy theo từng tỉnh • H01–H08

- Compose dùng APP_WORKERS=1 theo mặc định. Thử 2 rồi 4 trên máy có đủ CPU. Nếu triển khai thủ công, sao chép scripts/cluster.cjs vào cùng thư mục server.js của bản standalone và chạy node cluster.cjs. Các tiến trình dùng cùng bản dựng, AUTH_SECRET, SMTP_ENCRYPTION_KEY và MongoDB. Mỗi tiến trình có bộ nhớ đệm riêng. Chạy lịch sao lưu ở một nơi.
- MONGO_POOL_SIZE mặc định 24 cho mỗi tiến trình. Hai tiến trình có thể dùng 48 kết nối dữ liệu trên một máy chủ MongoDB, cộng kết nối giám sát. Hạn chờ hàng đợi 15 giây. Theo dõi CPU, hàng đợi và số kết nối trước khi tăng.
- TRUST_PROXY=false dùng SURVEY_SHARED_RPM=1200 theo từng liên kết mỗi phút. Khi bật proxy tin cậy và có IP được xác minh, SURVEY_IP_RPM=300 cho từng cặp liên kết và IP. Hai chế độ thay thế nhau. Với mạng dùng chung, đo số người thực tế sau NAT trước khi chọn. Dùng giá trị nguyên 1–10000. Giới hạn này không cam kết tốc độ. Gửi lại mã đã lưu trả về phiếu cũ. Giao diện thử lại tối đa hai lần khi lỗi mạng hoặc HTTP 429/502/503/504. Nếu máy chủ yêu cầu chờ hơn 90 giây thì thử lại thủ công.
- Chỉ dùng phiên bản bộ phiếu đã duyệt, tạo phiên bản mới khi thay đổi. Bản đã đọc có thể tồn tại thêm 30 giây sau khi sửa/thu hồi. Khi cần dừng ngay hãy tạm dừng liên kết trước. Trạng thái và hạn của liên kết, đợt và xã được đọc trực tiếp.
- Trước khi mở tỉnh tiếp theo, kiểm tra /api/health, nộp thử trên môi trường thử, kiểm tra nhận đúng mã khi gửi lại, xuất Excel và thử phục hồi. Đo từ máy khác qua HTTPS, có tải báo cáo và mạng dùng chung. Để quay về một tiến trình đặt APP_WORKERS=1 và tạo lại container app, giữ volume dữ liệu.

## Hàng chờ và hai máy riêng

Khi tách APP và DB, chạy theo mục Node và MongoDB riêng. Tệp Compose mặc định khởi chạy thêm MongoDB cục bộ. Trỏ MONGODB_URI đến máy DB trên mạng riêng. APP_WORKERS chỉ có hiệu lực nếu sao chép scripts/cluster.cjs vào thư mục standalone và chạy node --env-file=../../.env.production cluster.cjs từ đó. Khởi đầu với 1 tiến trình.

Ứng dụng chờ lần kết nối MongoDB đầu tiên trước khi chạy hàng chờ thư. Nếu không kết nối được, kiểm tra db.unavailable, /api/health, URI, quyền, DNS và kết nối giữa hai máy. Hàng chờ thử lại mỗi 10 giây. email.worker kèm stage load hoặc queue yêu cầu kiểm tra tải mô-đun hoặc truy vấn hàng chờ. email.failed phản ánh lỗi gửi từng thư. Khi cần, bật MAIL_WORKER_DIAGNOSTICS=true trên APP để quan sát email.poll.ok theo PID, sau đó tắt để giảm log. Chỉ số này xác nhận một vòng xử lý đã hoàn thành. Nghiệm thu thư phải kiểm tra cả trạng thái SENT và hộp thư nhận.

## Cập nhật Windows • Spec 31

- Sau khi nạp danh mục, Cục tạo đợt nháp trong Đợt khảo sát. Chọn bộ phiếu, lịch Việt Nam, chỉ tiêu và tỉnh. Chỉ khi xác nhận mở, các tỉnh đã chọn mới được nhận phiếu theo lịch. Liên kết đã tạo cho phép chuẩn bị QR trước. Không dùng QR thử cho bản chính thức.
- Với DB đã nạp bằng danh mục cũ, sao lưu, lập bảng đối chiếu và giữ nguyên phiếu. Nếu có liên kết sai, khóa đợt cũ, đối chiếu từng xã với Cục rồi tạo đợt đúng và phát QR mới. Không gán lại phiếu lịch sử dựa trên tên tỉnh.
- Gói mới cần manifest.json theo phiên bản. Cài mới bộ script dùng chung kể cả start.cjs nếu máy đã có bản trước. Lưu bản cũ và đối chiếu trước khi thay đổi. Không dùng -UseExistingBuild để phát hành. Xác nhận mã băm WinSW với Cục. Dùng Test-Readiness.ps1 -CheckPort khi dịch vụ đã dừng.
- Lịch dùng Run-Backup.ps1 đọc active.txt. Tài khoản gMSA riêng do quản trị miền cấp phải có quyền chạy tác vụ, đọc backup.env, active.txt, bản dựng và công cụ MongoDB, ghi thư mục backup-status và kho đích. Không cấp quyền đọc app.env. Nếu máy không thuộc miền, quản trị viên tạo tác vụ riêng trong Task Scheduler bằng tài khoản chuyên trách. Không dùng tài khoản APP.
- Kiểm tra Check-Backup.ps1 qua công cụ giám sát, báo đầu mối khi quá 25 giờ. Giữ bản sao ngoài hai máy trong 30 ngày, kiểm tra phục hồi hàng tháng trên DB trống. Mục tiêu mất tối đa 24 giờ và phục hồi trong 4 giờ. Đảm bảo cửa sổ ngừng ghi cho DB đơn, kể cả worker.
