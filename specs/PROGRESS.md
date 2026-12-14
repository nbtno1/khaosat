# PROGRESS REPORT — TIẾN ĐỘ THỰC HIỆN DỰ ÁN KHAOSAT

Báo cáo trạng thái dự án thời gian thực theo phương pháp Spec-Driven Development (SDD).

---

## 1. TỔNG QUAN TIẾN ĐỘ THEO YÊU CẦU

- **Giai đoạn hiện tại** · Chuẩn bị triển khai trên worktree admin-three-groups-demo, Spec 27.
- **Milestone hiện tại** · Nghiệm thu cục bộ bước 2. Cần thử tải và kiểm tra trên hạ tầng Cục trước khi vận hành.
- **Công việc tiếp theo** · Kiểm thử tải sau khi thống nhất kịch bản. Xem kết quả TASK-035 ở cuối báo cáo.
- **Công việc đã hoàn thành và được xác minh:**
  - **Milestone 1 HOÀN THÀNH 100% (3/3 tasks):** Khởi tạo Next.js 15, React 19, TypeScript strict mode, Tailwind CSS; 8 Mongoose models; Bộ seed data v3.3 chuẩn (16 nhóm việc, 87 chuyên đề, 64 benchmark, 40 vị trí, 34 tỉnh, pilot communes).
  - **Milestone 2 HOÀN THÀNH 100% (3/3 tasks - Cốt lõi MVP):** Bộ Zod schemas, hàm băm 4 điểm nghiệp vụ `computeBusinessHash`, 4 Public API Routes, Giao diện Cổng Khảo sát 4 Bước hoàn chỉnh chuẩn di động tại `/khao-sat/[token]`.
  - **Milestone 3 HOÀN THÀNH 100% (2/2 tasks - Rà soát Nghi trùng):** `DuplicateDetectionService`, 3 admin review routes, ghi log `AuditLog`, Giao diện `DuplicateReviewWorkbench` tại `/admin/reviews/duplicates`.
  - **Milestone 4 HOÀN THÀNH 100% (2/2 tasks - Analytics & 6 Bảng Tổng hợp):** `AnalyticsAggregationService` tính toán chuẩn xác 100% cho 6 bảng B1 đến B6; `CapacityGapService` tính toán khoảng thiếu hụt năng lực; Giao diện `AnalyticsTablesViewer` tại `/admin/analytics`. 26/26 tests PASS.
  - **Milestone 5 HOÀN THÀNH 100% (2/2 tasks - Suppression & Xuất ExcelJS):** `StatisticalDisclosureService` (Primary, Row, Secondary suppression ngưỡng < 5); `ExcelExportService` sinh file Excel 6 sheet định dạng kiểm toán; API `/api/admin/export/excel`. 5/5 test groups PASS.
  - **Milestone 6 HOÀN THÀNH 100% (2/2 tasks - Dashboard Quản trị, RBAC & Theo dõi Tiến độ):** Xác thực an toàn JWT HMAC SHA-256 trong HTTP-Only cookie, phân quyền RBAC, các API auth, trang Đăng nhập `/login`, Layout Quản trị, `ProgressMonitoringService`, các biểu đồ Recharts, Dashboard `/admin/dashboard`, trang Quản lý 34 Mã QR `/admin/campaigns` và API `/api/admin/campaigns/qr-zip` (ADR-008). 5/5 test groups PASS.
  - **Milestone 7 HOÀN THÀNH 100% (2/2 tasks - 23 E2E Test Cases & Production Go-Live):** Bộ test tự động 23 ca kiểm thử nghiệp vụ (`TC-01` đến `TC-23`) PASS 100%; Multi-stage `Dockerfile`, `docker-compose.yml`, `scripts/backup.sh`, API `GET /api/health`, biên dịch tối ưu hóa thành công 100%.
  - **Milestone 8 HOÀN THÀNH 100% (TASK-017 & ADR-010):** Phân hệ Hướng dẫn Sử dụng Động `SystemGuideService`, API Public `GET /api/public/guide`, API Admin `PATCH /api/admin/guide/sections/[key]`, Giao diện tra cứu `/admin/guide`, và `SurveyGuideModal` nhúng tại form khảo sát.
  - **Milestone 9 HOÀN THÀNH 100% (TASK-018 & ADR-011):** Phân hệ Cấu hình Danh mục ĐVHC `AdministrativeUnitsService`, quản lý 34 tỉnh/thành và 3.321 xã/phường/đặc khu hiệu lực 2026, Zod validation, 7 API routes, xuất Excel và đồng bộ 1-click từ tệp chuẩn CC BY 4.0.
  - **Milestone 10 HOÀN THÀNH 100% (TASK-019 & ADR-012):** Phân hệ Quản trị Bộ Câu hỏi `SurveyQuestionsAdminService`, quản lý 14 câu hỏi, nhóm việc, ngân hàng chuyên đề đào tạo, vai trò & mô tả mức, danh mục khó khăn & hình thức học, 8 API routes, giao diện `/admin/questions` 5 tabs chuyên nghiệp, kiểm thử 5/5 tests PASS.
  - **Milestone 11 HOÀN THÀNH 100% (TASK-020 & ADR-013):**
    - Rà soát và cấu hình 2 loại tài khoản quản trị: **Cục Công nghệ thông tin** (`cntt_admin` - quyền nghiệp vụ + đặc quyền xem log hệ thống) và **Admin** (`admin` - quyền nghiệp vụ, chặn xem log hệ thống).
    - Phân hệ Nhật ký Hệ thống (Audit Logging Engine): Ghi nhận tự động lịch sử truy cập, đăng nhập/đăng xuất, cảnh báo truy cập trái quyền, thao tác sửa câu hỏi, ĐVHC, thẩm tra nghi trùng, xuất Excel, tải QR ZIP.
    - Giao diện Quản trị Nhật ký (`/admin/audit-logs`) đạt tiêu chuẩn Full-Height Zero-Page-Scroll, 4 thẻ KPIs, bảng cuộn nội bộ sticky thead, modal JSON metadata, xuất CSV.
    - Chuẩn hóa toàn bộ Cổng Quản trị đạt tiêu chuẩn Full-Height Zero-Page-Scroll: page không bao giờ xuất hiện thanh cuộn ngoài, các bảng dữ liệu cuộn độc lập bên trong container.
  - **Milestone 12 HOÀN THÀNH 100% (TASK-021 & ADR-014):**
    - Tối giản hóa giao diện Đăng nhập (`/login`): Thu gọn card `max-w-[390px]`, bỏ khối 5 nút preset, thêm toggle ẩn hiện mật khẩu, hàng gợi ý một chạm `Gợi ý: Cục CNTT • Admin`.
    - Dọn dẹp sạch sẽ toàn bộ các badge/tag kỹ thuật trên tiêu đề các trang Admin.
    - Cơ chế Progressive Item Rendering Engine (`useProgressiveItems`): Render ngay frame đầu 3-6 items trong < 16ms, streaming mượt mà trên 5 tabs Quản trị Câu hỏi, 6 Bảng Phân tích, và 34 Tỉnh ĐVHC.
    - Đồng bộ hóa toàn diện hướng dẫn Agent (`AGENTS.md`, `.agents/`) hỗ trợ làm việc đa thiết bị (Cross-Device Readiness).
  - **Milestone 13 HOÀN THÀNH 100% (TASK-022, TASK-023, TASK-024 & ADR-015):**
    - **Quản trị Người dùng & Phân quyền RBAC (`/admin/users`):** Dịch vụ `UserAdminService`, 6 RESTful APIs, giao diện Full-Height Zero-Page-Scroll, 4 thẻ KPIs, phân công địa bàn 34 tỉnh, khóa/mở khóa tài khoản, đổi mật khẩu, bảo vệ superadmin. 6/6 tests PASS.
    - **Sổ Quản lý Đường dẫn & Vòng đời Token (`/admin/campaigns`):** Dịch vụ `CampaignLinkService`, APIs đóng/mở nhận phiếu từng tỉnh, đổi mã bảo mật `rotateToken` sinh mã QR mới và bảo toàn dữ liệu cũ.
    - **Bản Đề xuất Đào tạo 12 Mục Chuẩn (`/admin/training-proposals`):** Model `TrainingProposal`, dịch vụ `TrainingProposalService` tự động sinh bản thảo 12 mục chuẩn từ số liệu 6 bảng, giao diện soạn thảo văn bản hành chính in ấn chuẩn (Print CSS), ký duyệt điện tử. 6/6 tests PASS.
    - **Xuất Dữ liệu Thô Mã hóa (Raw Data Export):** Endpoint `GET /api/admin/export/raw-data` và nút bấm tại `/admin/analytics` xuất file Excel danh sách toàn bộ phiếu khảo sát ẩn danh phục vụ lưu trữ kiểm toán độc lập.
- **Công việc chưa hoàn thành:** Không còn task tồn đọng. 100% Backlog đã hoàn thành.
- **Vướng mắc / Điểm chặn (Blockers):** Không có blocker nào.
- **Kết quả kiểm thử toàn diện:**
  - `npm run test:validations`: 12/12 TESTS PASS (100%).
  - `npm run test:api`: 12/12 TESTS PASS (100%).
  - `npm run test:duplicates`: 8/8 TESTS PASS (100%).
  - `npm run test:analytics`: 26/26 TESTS PASS (100%).
  - `npm run test:excel`: 5/5 GROUPS PASS (100%).
  - `npm run test:auth`: 5/5 GROUPS PASS (100%).
  - `npm run test:e2e`: 23/23 OFFICIAL BUSINESS TESTS PASS (100%).
  - `npm run test:guide`: 5/5 GROUPS PASS (100%).
  - `npm run test:dvhc`: 5/5 TESTS PASS (100%).
  - `npm run test:questions`: 5/5 TESTS PASS (100%).
  - `npm run test:users`: 6/6 TESTS PASS (100%).
  - `npm run test:proposals`: 6/6 TESTS PASS (100%).
  - `npm run typecheck`: PASS (0 errors).

---

## 2. BẢNG THEO DÕI TIẾN ĐỘ THEO MILESTONE

| Milestone | Tên Milestone | Số Tasks | Tasks Hoàn thành | Tỷ lệ (%) | Trạng thái |
|:---:|:---|:---:|:---:|:---:|:---:|
| **M1** | Thiết lập Dự án & Database Schemas | 3 | 3/3 | **100%** | **HOÀN THÀNH** |
| **M2** | Cổng Khảo sát & Dynamic Survey Engine (MVP) | 3 | 3/3 | **100%** | **HOÀN THÀNH** |
| **M3** | Kiểm soát Gửi đúp & Rà soát Nghi trùng | 2 | 2/2 | **100%** | **HOÀN THÀNH** |
| **M4** | Analytics Engine & 6 Bảng Tổng hợp (B1-B6) | 2 | 2/2 | **100%** | **HOÀN THÀNH** |
| **M5** | Thuật toán Suppression & Xuất ExcelJS | 2 | 2/2 | **100%** | **HOÀN THÀNH** |
| **M6** | Admin Dashboard, RBAC & Theo dõi tiến độ | 2 | 2/2 | **100%** | **HOÀN THÀNH** |
| **M7** | 23 Ca kiểm thử E2E & Triển khai Production | 2 | 2/2 | **100%** | **HOÀN THÀNH** |
| **M8** | Phân hệ Hướng dẫn Sử dụng Phần mềm | 1 | 1/1 | **100%** | **HOÀN THÀNH** |
| **M9** | Cấu hình Danh mục Đơn vị Hành chính | 1 | 1/1 | **100%** | **HOÀN THÀNH** |
| **M10** | Quản trị Bộ Câu hỏi & Chuyên đề Đào tạo | 1 | 1/1 | **100%** | **HOÀN THÀNH** |
| **M11** | Phân hệ Nhật ký Hệ thống & Dual-Admin RBAC | 1 | 1/1 | **100%** | **HOÀN THÀNH** |
| **M12** | Tối Giản Auth UX & Progressive Tab Rendering | 1 | 1/1 | **100%** | **HOÀN THÀNH** |
| **M13** | Quản trị Người dùng, Sổ Link & Đề xuất Đào tạo | 3 | 3/3 | **100%** | **HOÀN THÀNH** |
| **TỔNG CỘNG** | **Toàn bộ Dự án** | **24** | **24/24 Code (100%)** | **100% HOÀN THÀNH** | **READY FOR GO-LIVE** |


## Cập nhật 19/11/2026 — TASK-025: Hợp nhất giao diện

Đã rà soát ba commit UI kết thúc ở `a84883a`, sửa lỗi màn hình nhỏ, cuộn nội bộ, font, label/focus và số thứ tự hiển thị. Typecheck, lint, build và 12 bộ kiểm thử đều exit 0; 54 kiểm tra trình duyệt và 18 kiểm tra bố cục qua. CRUD kiểm tra trên MongoDB riêng. Không đổi backend/dữ liệu; giữ nguyên WIP ở worktree gốc.

Bằng chứng: [UI-MERGE-2026-11-19](reviews/UI-MERGE-2026-11-19.md). Hình thức bàn giao: merge commit giữ lịch sử trên main; push thường và đối chiếu SHA remote. Không triển khai hoặc seed database.


## ADM-DEMO-2026-11-23 — Demo quản trị ba nhóm
- TASK-026 đã nghiệm thu demo local trên nhánh feat/admin-three-groups-demo từ main 64cb1b9.
- Đã có 3 tài khoản DB riêng, 160 phiếu minh họa, 10/4/3 menu; guard cho mọi phương thức API Admin, scope/suppression server, phiên được thu hồi khi đổi tài khoản.
- 13 bộ kiểm thử nghiệp vụ đã PASS sau sửa đóng kết nối MongoDB trong test; typecheck/lint PASS với 9 warning cũ. Build đã chạy tại cổng 3001. 237 kiểm tra trình duyệt/API và 26 kiểm tra vận hành đạt. Các tệp bằng chứng nằm tại docs/evidence/admin-demo/.
- Hướng dẫn: docs/HUONG-DAN-DEMO-QUAN-TRI-2026-11-23.md. Không thay source WIP/database gốc; không merge/push main.

## TASK-027 — Giao diện Trường/Đơn vị và giải thích nghi trùng

- Demo local cổng 3001 cập nhật Trường 6 mục, Đơn vị 2 mục chính, trình bày số liệu cùng hệ giao diện Cục. B3 ưu tiên chỉ số chính, điện thoại dùng thẻ mở rộng.
- Đợt khảo sát và nghi trùng của Trường là hai bề mặt đọc riêng. Màn Cục hiện phiếu nộp trước trong cùng đợt và yêu cầu căn cứ cho cả tính và loại phiếu.
- 69 kiểm tra trình duyệt/API đạt ở 320×568, 390×844, 768×900 và 1440×900, 0 lỗi JavaScript. Hướng dẫn: docs/HUONG-DAN-RA-SOAT-NGHI-TRUNG-DEMO.md.

## TASK-028 — Trường chốt nghi trùng

- Cập nhật demo 3001 theo Spec 20. Trường chốt từng phiếu; Cục sửa và đọc lịch sử. Hai nhóm phiếu tổng hợp được thêm riêng vào DB demo để xem lịch sử và thực hành.
- 20 kiểm tra trình duyệt/API đạt. Typecheck, lint, build, 236 kiểm tra phân quyền, 8 kiểm tra nghi trùng và ca tích hợp có cạnh tranh cập nhật đều đạt.

## TASK-029 — UI dùng chung cho Cục, Trường và Đơn vị

- Hoàn thành Spec 21 trên nhánh demo. Cục và Trường dùng chung sáu màn hình, Đơn vị dùng chung hai màn hình theo địa bàn. Dữ liệu khảo sát hiện có được giữ nguyên.
- Bản build chạy cổng 3001. Đã đối chiếu menu và màn hình bằng ba tài khoản, kiểm tra phạm vi API và các bảng B1–B6. Có 53 kiểm tra trình duyệt/API đạt, 0 lỗi JavaScript. Kiểm tra responsive Phân tích đạt ở 320, 390, 768, 1366 và 1440 px.
- Tiếp tục quản lý cơ chế cấp tài khoản chính thức và các hạng mục ngoài phạm vi demo trong backlog hiện tại.


## TASK-030 — Phân tích dùng chung và chuẩn bị demo họp

- Hoàn thành Spec 22 trên nhánh demo. B1 mặc định, B2 giữ mã nhóm, B3 mở chi tiết theo dòng, B4 ưu tiên sáu tháng, B5 có phân loại và mẫu số, B6 có biểu đồ năm hình thức.
- Cục xem nội bộ hoặc bản đã bảo vệ trên cùng trang. Trường và Đơn vị nhận số liệu đã bảo vệ tại máy chủ. Demo giữ dữ liệu hiện có và chạy cổng 3001.
- File bàn giao `docs/GIOI-THIEU-QUAN-TRI-DEMO.html` đã kiểm tra năm ảnh nhúng, mục lục, bố cục 390 px và tạo bản in A4. Có 63 kiểm tra trình duyệt/API/tệp họp đạt, 0 lỗi JavaScript.
- Tỷ lệ phản hồi tại B6 chờ xác định mẫu số. Tài khoản đăng nhập chính thức và các hạng mục ngoài demo giữ trong backlog hiện tại.


## TASK-031 — Phân tích dễ đọc và thanh điều hướng thu gọn

- Đã cập nhật màu theo ý nghĩa của số liệu, thanh bên mở rộng hoặc thu gọn theo lựa chọn đã lưu, và hộp Cách đọc số liệu. Giữ dữ liệu và ma trận quyền.
- Demo cổng 3001. Đã kiểm tra Cục, Trường, Bắc Ninh, chú giải, điều hướng khi thu gọn, ghi nhớ khi tải lại, Escape trên điện thoại và file giới thiệu cập nhật. 89 kiểm tra đạt, 0 lỗi JavaScript.


## TASK-032 — Một báo cáo trong demo

- Demo cổng 3001 hiển thị một báo cáo tổng hợp cho Cục, Trường và Đơn vị. Kiểm tra ba tài khoản cho cùng số liệu ở Bắc Ninh, có số đếm 1–4. Kiểm tra 403 ngoài địa bàn và ngoài quyền xuất đạt.
- File giới thiệu, ảnh và chú giải đồng bộ với demo. Prompt Antigravity có tên đầu ra và cấu trúc file bàn giao. 96 kiểm tra trình duyệt/API/tệp đạt, 0 lỗi JavaScript.
- Ngoại lệ hiển thị số đếm nhỏ chỉ có hiệu lực với cấu hình dữ liệu minh họa được nhận diện bởi launcher.

## TASK-033 — Các mục đã duyệt sau rà soát demo

- Vị trí chuẩn chỉ hiện nhóm gợi ý, vị trí khác có đủ 16 nhóm. Máy chủ kiểm tra dữ liệu theo link và bộ phiếu rồi lưu câu trả lời gốc và dấu cấu hình.
- Trường chỉ tạo tài khoản Đơn vị theo tỉnh được giao. Trường hoặc Cục duyệt một lần để Đơn vị cùng địa bàn xem và tải đề xuất.
- Trường và Đơn vị nhận báo cáo đã bảo vệ cả trên demo. Cục xuất căn cứ phiếu và lưu kỳ báo cáo B1–B6 để tải lại.
- Seed đã chạy lặp trên MongoDB thử nghiệm với 34 tỉnh, 3.321 xã, 34 liên kết, một đợt nháp và một tài khoản Cục. Build production trên máy local, kiểm tra cấu hình Compose và kiểm thử tự động đã chạy. Audit production còn 5 mức cao và 7 mức trung bình, 0 critical.
- [DEPLOY.md](../DEPLOY.md) mô tả các bước dùng khi có máy chủ và URL HTTPS. Docker Engine chưa chạy trên máy kiểm thử.

## TASK-034 — Sau nghiệm thu ba vai trò

- UI-01 đã kiểm tra bằng cùng gói dựng ở hai môi trường runtime. Demo điền nhanh Cục, Trường và Bắc Ninh. Production chỉ có form và không nhận dữ liệu điền nhanh. Lỗi đăng nhập nhận focus, trạng thái phiên hết hạn có thông báo riêng.
- Luồng Trường lấy số liệu đã công bố khi sinh đề xuất, có mốc dữ liệu và tên trên Word. Bản xem thử theo tỉnh mở được và thao tác thử gửi không ghi phiếu.
- Lịch tương lai trong quản trị hiện “Chưa mở”. Màn khảo sát công khai cũng báo thời điểm sẽ mở theo giờ Việt Nam. QR được dựng cùng địa chỉ công bố của liên kết.
- B3 trên khung 320 × 568 px có 276 px vùng đọc, tăng từ mức 116 px ở lần nghiệm thu trước. Nút xuất báo cáo có thể mở qua bộ lọc.
- So sánh luồng, tệp và kết quả build tại thư mục `output/sau-chot-demo-20261213` bên ngoài worktree. Test dữ liệu minh họa riêng, giữ nguyên dữ liệu vận hành.
- Build production, typecheck và 15 bộ kiểm thử đạt. Hai lượt gửi đồng thời với cùng khóa nhận cùng mã phiếu và chỉ lưu một lần. Đối chiếu trình duyệt có 12 ca luồng ba vai trò, 12 kiểm tra đăng nhập và B3, một ca lịch hiệu lực và năm kiểm tra màn quản trị. Lint có 11 cảnh báo.
- Bản đề xuất Bắc Ninh ghi đúng 84 phiếu hợp lệ, Word mang tên đã biên tập, QR trùng URL công bố và hai lượt tải cùng mã kỳ báo cáo trùng từng byte. Excel Cục chứa hai phiếu vừa nộp và Excel công bố giữ các ô đã ẩn.

## TASK-035 — Chuẩn bị vận hành và thư tự động

- Hoàn tất trên demo ngày 13/12/2026. D03–D07 theo Spec 27. Giữ đăng nhập nhanh cho Cục, Trường, Bắc Ninh trên demo. Production không cung cấp các lựa chọn này. Hướng dẫn tại docs/CAU-HINH-EMAIL.md và DEPLOY.md.
- Cài mới theo lockfile thành công với npm ci --ignore-scripts. Audit production 0 cảnh báo. Còn thông báo npm về một số gói cũ. Lint với ngưỡng 0, TypeScript, build và Docker Compose config đạt. Đã chạy đủ 16 bộ kiểm thử, chạy lại 6 bộ liên quan sau sửa khởi động MongoDB. Ghi nhận lỗi khởi tạo chỉ mục trước kết nối trên lần chạy browser đầu. Đã bật chờ kết nối và thử lại bản standalone.
- Trình duyệt đạt 12/12 luồng và 12 kiểm tra UI. Máy chủ SMTP giả nhận thư thử, kích hoạt và đặt lại qua STARTTLS. 84 phiếu hợp lệ, bảo vệ 59 ô, Excel gốc đủ hai mã vừa nộp. Tiêu đề Word, URL QR và hai tệp cùng kỳ khớp.
- Đã phục hồi 15 tập dữ liệu gồm 155 phiếu và GridFS vào MongoDB thử riêng. Bản ghi BSON và tên chỉ mục trùng nguồn. Từ chối đích đã có dữ liệu. Mô phỏng ngắt DB trả 503 với mã sự cố, liveness 200.
- Bằng chứng tại ../../buoc2-20261213/BAO-CAO-BUOC-2.html. Chưa bật lịch trên máy chủ thật, chưa gửi email ra ngoài, chưa chạy Docker Engine, proxy HTTPS hay thử tải. Cần kiểm tra cơ chế xác thực SMTP và hạn mức của Cục trước khi vận hành.


## H01–H08 • 13/12/2026

Bản dựng standalone tại máy thử. Xem ../../DOCS-KHAOSAT/index.html và 05-tai-moi/ket-qua.html để tra số liệu, giới hạn và cấu hình thí điểm. Mức gửi dồn 100–1.000 chưa đạt 500 ms.

## 13/12/2026 • Hàng chờ email

Đã xác minh 36 thư qua SMTP TLS cục bộ, 936 phiếu và phân loại lỗi. Xem ../../DOCS-KHAOSAT/09-email/ket-qua.html.

## 13/12/2026 • Windows Server

Đã kiểm tra đóng gói demo bằng PowerShell 5.1, XML, Node và -WhatIf. Hồ sơ tại ../../DOCS-KHAOSAT/10-windows/index.html.

## 13/12/2026 • Chốt A01–C03

DB thử mới nạp hai lần. Kiểm tra tạo nháp, lịch, chọn tỉnh, ZIP, gửi lại và tra cứu kỳ 101. Không sửa DB cũ.
