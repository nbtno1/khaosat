# REQUIREMENTS TRACEABILITY MATRIX (RTM) — MA TRẬN TRUY VẾT YÊU CẦU

Bảng ma trận này liên kết chặt chẽ toàn bộ chuỗi phát triển: **Tài liệu nguồn → Yêu cầu nghiệp vụ (BR) → Yêu cầu chức năng (FR) → Thiết kế DB & API → File mã nguồn dự kiến → Test Cases (TC)**.

| Tài liệu Nguồn | Mã Yêu cầu Nghiệp vụ | Mã Yêu cầu Chức năng | Mô hình DB & API liên quan | File Mã nguồn dự kiến (src/) | Ca kiểm thử xác minh (TC) | Trạng thái |
|:---|:---|:---|:---|:---|:---|:---:|
| `Bộ phiếu...` Phần I | BR-01 (Thông tin chung) | FR-009, FR-013 | `SurveyResponse.part1`<br>`POST /api/public/survey/submit` | `src/components/survey/StepGeneralInfo.tsx`<br>`src/lib/validations/part1.ts` | TC-01, TC-02 | Spec Defined |
| `Bộ phiếu...` Phụ lục 2 | BR-02 (Gợi ý theo vị trí) | FR-005, FR-009 | `PositionWorkgroupsMapping`<br>`GET /api/public/survey/position-mapping` | `src/services/survey-engine.service.ts`<br>`src/components/survey/StepWorkgroups.tsx` | TC-13 | Spec Defined |
| `Bộ phiếu...` Phần II | BR-03 (16 nhóm & Early exit) | FR-010 | `SurveyResponse.part2`<br>`SurveyResponse.isOutOfScope` | `src/components/survey/StepWorkgroups.tsx`<br>`src/services/survey-engine.service.ts` | TC-01, TC-02, TC-05 | Spec Defined |
| `Bộ phiếu...` Phần III | BR-04 (Vòng lặp Part III) | FR-011 | `SurveyResponse.part3`<br>`SurveySchemaConfig.roles` | `src/components/survey/StepDynamicEvaluation.tsx`<br>`src/components/survey/RoleEvaluationCard.tsx` | TC-03, TC-04 | Spec Defined |
| `Bộ phiếu...` Câu 9 & Thuyết minh II.A | BR-05 (Thang 4 mức theo vai trò) | FR-011 | `SurveySchemaConfig.roles`<br>`SurveyResponse.part3.evaluations` | `src/components/survey/RoleLevelSelector.tsx` | TC-03 | Spec Defined |
| `Bộ phiếu...` Câu 10 | BR-06 (Khó khăn & mục độc quyền) | FR-011 | `SurveyResponse.part3.difficulties`<br>`SurveySchemaConfig.difficulties` | `src/components/survey/DifficultySelector.tsx` | TC-04, TC-10, TC-11 | Spec Defined |
| `Bộ phiếu...` Câu 11 & 12 | BR-07 (Nội dung & Mức độ cần học) | FR-011 | `SurveyResponse.part3.selectedTopics`<br>`SurveyResponse.part3.urgencyLevel` | `src/components/survey/TopicChecklist.tsx` | TC-12 | Spec Defined |
| `Bộ phiếu...` Phần IV | BR-08 (Hình thức học & Góp ý) | FR-013 | `SurveyResponse.part4` | `src/components/survey/StepLearningPreferences.tsx` | TC-14 | Spec Defined |
| `Thuyết minh...` III.1 [600] | BR-09 (Dọn dẹp state khi quay lại) | FR-012 | Client State & Server Validation | `src/hooks/useSurveyFormState.ts`<br>`src/services/survey-engine.service.ts` | TC-06, TC-07, TC-08, TC-09 | Spec Defined |
| `Phương án...` V.5 | BR-10 (Kiểm soát phiếu nghi trùng) | FR-014, FR-015 | `SurveyResponse.businessHash`<br>`SurveyResponse.isSuspectedDuplicate`<br>`GET /api/admin/reviews/duplicates` | `src/services/duplicate-detection.service.ts`<br>`src/app/(admin)/admin/reviews/page.tsx` | TC-15, TC-16 | Spec Defined |
| `Thuyết minh...` III.5 | BR-11 (Tổng hợp 6 Bảng B1-B6) | FR-016 -> FR-021 | MongoDB Aggregation Pipelines<br>`GET /api/admin/analytics/tables` | `src/services/analytics-aggregation.service.ts`<br>`src/components/admin/analytics/TablesView.tsx` | TC-17, TC-18 | Spec Defined |
| `Thuyết minh...` IV [676-685] | BR-12 (Tính khoảng thiếu hụt) | FR-018 | `BenchmarkMatrix`<br>`B3 Aggregator` | `src/services/capacity-gap.service.ts` | TC-17, TC-18 | Spec Defined |
| `Thuyết minh...` III.6 [632] | BR-13 (Thuật toán ẩn danh <5) | FR-022 | `StatisticalDisclosureService` | `src/services/statistical-disclosure.service.ts`<br>`src/lib/suppression-engine.ts` | TC-19, TC-20, TC-21 | Spec Defined |
| `Phương án...` V.6 | BR-14 (Phân quyền 5 nhóm tài khoản) | FR-001, FR-002 | `User.role`<br>`Next.js Middleware RBAC` | `src/middleware.ts`<br>`src/lib/auth.ts` | TC-22 | Spec Defined |
| `Phương án...` V.7 & VII | BR-15 (Xuất báo cáo Excel đa sheet) | FR-023 | `ExcelReportExportService`<br>`GET /api/admin/export/excel` | `src/services/excel-export.service.ts` | TC-23 | Spec Defined |
| `Phương án...` V.4 | BR-16 (Quản lý Link & Mã QR) | FR-007, FR-008 | `SurveyLink`<br>`Campaign` | `src/services/campaign-link.service.ts`<br>`src/app/(admin)/admin/campaigns/page.tsx` | TC-13 | Spec Defined |
| Quyết định Kiến trúc ADR-010 | BR-17 (Cẩm nang Hướng dẫn Động) | FR-024 (Dynamic System Guide) | `SystemGuide`<br>`GET /api/public/guide`<br>`PATCH /api/admin/guide/sections/[key]` | `src/services/system-guide.service.ts`<br>`src/app/(admin)/admin/guide/page.tsx`<br>`src/components/survey/SurveyGuideModal.tsx` | Task 17 Guide Tests (5/5 PASS) | Hoàn thành (COMPLETED) |
| Quyết định Kiến trúc ADR-011 | BR-18 (Quản trị ĐVHC 34 Tỉnh & 3.321 Xã) | FR-025 (Admin Units 2-level) | `AdministrativeUnitsService`<br>`/api/admin/administrative-units/...` | `src/services/administrative-units.service.ts`<br>`src/app/(admin)/admin/administrative-units/page.tsx` | TC-DVHC-01 đến TC-DVHC-05 (5/5 PASS) | Hoàn thành (COMPLETED) |
| Quyết định Kiến trúc ADR-012 | BR-19 (Quản trị Bộ Câu hỏi & Chuyên đề) | FR-004, FR-005, FR-006 (Dynamic Schema & Question Admin) | `SurveySchemaConfig.questions`<br>`/api/admin/questions/...` | `src/services/survey-questions-admin.service.ts`<br>`src/app/(admin)/admin/questions/page.tsx` | TC-QA-01 đến TC-QA-05 (5/5 PASS) | Hoàn thành (COMPLETED) |
| Quyết định Kiến trúc ADR-013 | BR-20 (Dual-Admin RBAC & Nhật ký Hệ thống) | FR-026 (Audit Logging & Defense-in-depth) | `AuditLog`<br>`/api/admin/audit-logs` | `src/services/audit-log.service.ts`<br>`src/app/(admin)/admin/audit-logs/page.tsx` | TC-AUDIT-01 đến TC-AUDIT-04 (4/4 PASS) | Hoàn thành (COMPLETED) |
| Quyết định Kiến trúc ADR-014 | BR-21 (Progressive Tab Rendering & Zero-Page-Scroll) | NFR-UX-01, NFR-PERF-01 | Custom Hook `useProgressiveItems`<br>Layout Shell `h-screen overflow-hidden` | `src/hooks/useProgressiveItems.ts`<br>`src/app/(admin)/layout.tsx`<br>`src/app/(auth)/login/page.tsx` | TC-PERF-01, TC-UI-01 (PASS) | Hoàn thành (COMPLETED) |
| `Phương án...` V.6 & ADR-015 | BR-22 (Quản trị Người dùng & Thu hồi quyền) | FR-027 (User Admin & Assignment) | `UserAdminService`<br>`/api/admin/users/...` | `src/services/user-admin.service.ts`<br>`src/app/(admin)/admin/users/page.tsx` | TC-USER-01 đến TC-USER-06 (6/6 PASS) | Hoàn thành (COMPLETED) |
| `Phương án...` V.4 & ADR-015 | BR-23 (Sổ Quản lý Link & Đổi Token theo tỉnh) | FR-008, FR-028 (Link Lifecycle & Rotation) | `CampaignLinkService`<br>`/api/admin/campaigns/links/...` | `src/services/campaign-link.service.ts`<br>`src/app/(admin)/admin/campaigns/page.tsx` | Campaign Links API & Typecheck (PASS) | Hoàn thành (COMPLETED) |
| `Thuyết minh...` V.3 & ADR-015 | BR-24 (Bản Đề xuất Đào tạo 12 Mục & Raw Data) | FR-029 (12-Point Proposal & Raw Export) | `TrainingProposal`<br>`/api/admin/training-proposals/...`<br>`/api/admin/export/raw-data` | `src/services/training-proposal.service.ts`<br>`src/app/(admin)/admin/training-proposals/page.tsx` | TC-PROP-01 đến TC-PROP-06 (6/6 PASS) | Hoàn thành (COMPLETED) |


## Theo dõi bảo trì giao diện — TASK-025 (19/11/2026)

| Yêu cầu hiện hành | Thực hiện | Xác minh |
|---|---|---|
| Spec 10, Spec 14; giữ BR-03 đến BR-09 và ADR-014 | `src/app/(admin)/`, `src/app/(auth)/login/page.tsx`, `src/components/survey/`, `src/components/common/Select.tsx`, `src/app/globals.css` | 12 script kiểm thử; 54 kiểm tra trình duyệt; 18 kiểm tra bố cục; [evidence](evidence/ui-modernization-2026-11-19.json) |

Không bổ sung yêu cầu nghiệp vụ hoặc thay đổi mapping database/API. Các task đã hoàn thành trước đó giữ nguyên.


## ADM-3GROUPS — Phê duyệt 23/11/2026
| Yêu cầu | Mã nguồn | Bằng chứng |
|---|---|---|
| Ba nhóm quyền, API và UI nhất quán | src/lib/admin-policy.ts; src/lib/admin-access.ts; src/components/admin/AdminSession.tsx; src/app/(admin)/layout.tsx | tests/services/admin-demo.test.ts; docs/evidence/admin-demo/qa.json |
| Đơn vị chỉ đúng phạm vi, không có số gốc đã ẩn | src/lib/report-scope.ts; src/services/admin-report.service.ts; src/app/api/admin/progress/route.ts; src/app/api/admin/analytics/tables/route.ts | unit publication/scope; browser/API negative matrix |
| Tài khoản bị thu hồi phiên | src/models/User.ts; src/lib/auth.ts; src/services/user-admin.service.ts; src/app/api/auth/me/route.ts | khóa/reset/đổi scope/xóa: HTTP 401 với cookie cũ |
| Demo không ảnh hưởng dữ liệu thật | scripts/admin-demo.cjs; scripts/seed-admin-demo.ts | docs/evidence/admin-demo/data-preservation.json |
| QR/đường dẫn cùng nguồn, phiếu cũ giữ nguyên | src/services/public-survey-data.service.ts; src/services/campaign-link.service.ts; src/services/progress-monitoring.service.ts; src/app/api/admin/campaigns/qr-zip/route.ts | docs/evidence/admin-demo/qr-export-checks.json |

## TASK-027 — Spec 19

- Menu 6/2 và API chỉ xem: src/lib/admin-policy.ts, src/app/api/admin/campaigns/overview/route.ts, src/app/api/admin/reviews/duplicates/overview/route.ts. Bằng chứng: docs/evidence/role-workspaces-v2/qa.json.
- Rà soát và so đúng đợt: src/components/admin/DuplicateReviewWorkbench.tsx, src/services/duplicate-detection.service.ts, tests/services/duplicate-review-campaign.test.ts.

## TASK-028 — Spec 20

- Hồ sơ và phân quyền: src/app/api/admin/reviews/duplicates/cases/route.ts, src/lib/admin-policy.ts, src/components/admin/SchoolDuplicateCases.tsx.
- Chốt, sửa và lịch sử: src/services/duplicate-detection.service.ts, src/components/admin/ReviewDecisionHistory.tsx, src/models/SurveyResponse.ts.
- Kiểm thử: tests/services/duplicate-review-campaign.test.ts và docs/evidence/school-decision/qa.json.

## TASK-029 — Spec 21

| Yêu cầu | Mã nguồn | Kiểm thử |
|---|---|---|
| Trường khớp sáu mục đầu Cục, Đơn vị có hai mục | `src/lib/admin-policy.ts`, `src/app/(admin)/layout.tsx` | So menu theo tên, thứ tự, URL và khung tiêu đề ở ba phiên |
| Phạm vi và số liệu đã bảo vệ | Trang dashboard, `ReadOnlyReports.tsx`, `admin-report.service.ts` | Chart, bảng, B1–B6, yêu cầu ngoài phạm vi, thử chế độ nội bộ từ Đơn vị |
| Tra cứu đợt, địa bàn tham gia, Tỉnh/Xã | Trang campaigns, administrative-units và API GET liên quan | Thử bộ lọc, xem xã, đối chiếu DTO công bố và quyền xuất |
| Rà soát và đề xuất theo quyền | `DuplicateReviewWorkbench.tsx`, trang training-proposals | Hộp chốt và sửa, lý do bắt buộc, danh sách đã duyệt và văn bản chỉ đọc |

Bằng chứng trình duyệt và API tại `docs/evidence/shared-admin-workspaces/qa.json`. Kiểm tra chính sách tại `tests/services/admin-demo.test.ts`.


## TASK-030 — Spec 22

| Yêu cầu | Mã nguồn | Kiểm thử |
|---|---|---|
| Một giao diện cho ba vai trò, bảo vệ đi theo phạm vi | `AnalyticsTablesViewer.tsx`, `ReadOnlyReports.tsx`, `analytics/tables/route.ts` | Ba phiên đăng nhập, URL, 6 tab, zero-scroll và chi tiết B3 trên màn hình nhỏ |
| Mẫu số, lý do loại và nội dung B1–B6 | `admin-report.service.ts`, `report-types.ts` | 257 kiểm tra quyền/công bố, 26 kiểm tra B1–B6 |
| Phạm vi đợt và địa bàn, xuất theo quyền | `analytics/campaigns/route.ts`, `export/raw-data/route.ts` | So phạm vi Bắc Ninh, chặn xuất Trường, liên kết Excel giữ chế độ và đợt, bộ kiểm thử Excel |
| Tệp giới thiệu quản trị | `docs/GIOI-THIEU-QUAN-TRI-DEMO.html` | Năm ảnh nhúng, mục lục, mở phiếu đúng địa bàn, in A4 |

Bằng chứng trình duyệt tại `docs/evidence/analytics-meeting/qa.json`.


## TASK-031 — Spec 23

| Yêu cầu | Mã nguồn | Kiểm thử |
|---|---|---|
| Màu theo ý nghĩa số liệu, ba vai trò | `AnalyticsTablesViewer.tsx`, `ReadOnlyReports.tsx`, `RoleWorkspace.tsx` | Sáu tab, chế độ bảo vệ, nội dung được phép và viewport 320–1440 px |
| Thanh bên thu gọn và lưu trạng thái | `src/app/(admin)/layout.tsx` | Thu bằng bàn phím, điều hướng, tải lại, mở lại ở cả ba vai trò và menu điện thoại |
| Giải thích và tệp trình diễn | `AnalyticsNumberHelp.tsx`, `docs/GIOI-THIEU-QUAN-TRI-DEMO.html` | Hộp giải thích, Escape, chú giải trong file, ảnh nhúng và in |

Bằng chứng tại `docs/evidence/analytics-polish/qa.json`.


## TASK-032 — Spec 24

| Yêu cầu | Mã nguồn | Kiểm thử |
|---|---|---|
| Một báo cáo và số đếm nhỏ trong demo | `admin-demo-env.ts`, `admin-report.service.ts`, `analytics/tables/route.ts` | So ba tài khoản cùng phạm vi, số đếm 1–4, URL cũ và chính sách ngoài demo |
| Quyền địa bàn, lý do loại và xuất | `reportScope`, `analytics/tables/route.ts`, `export/excel/route.ts` | 403 trái phạm vi và quyền xuất, nội dung theo vai trò và tệp Excel |
| Chú giải và tài liệu | `AnalyticsTablesViewer.tsx`, `AnalyticsNumberHelp.tsx`, `SystemGuideService`, file giới thiệu và prompt | Cả ba vai trò, chú giải, hướng dẫn, ảnh nhúng, mục lục, in A4 và tên file rà soát |

Bằng chứng tại `docs/evidence/demo-single-report/qa.json`.

## TASK-033 — Spec 25

| Yêu cầu | Mã nguồn | Kiểm thử |
|---|---|---|
| L01, L09 / AC-31 | `survey-position.ts`, `validations/survey-context.ts`, `public-survey-data.service.ts`, API nộp phiếu | Vị trí chuẩn và vị trí khác, tỉnh và phiên bản, dữ liệu phiếu gốc |
| L02 / AC-32 | `admin-policy.ts`, `/admin/users`, API `users` và SMTP | Tạo đúng địa bàn, API danh sách và SMTP chặn Trường |
| L03 / AC-33 | `admin-report.service.ts`, `report-scope.ts`, `report-archive.service.ts`, API xuất | Excel đối chiếu màn hình, xuất gốc và kho theo quyền, ZIP lưu tải lại trùng byte |
| L04 / AC-34 | `training-proposal.service.ts`, `published-proposal.ts`, API duyệt và Word | Nháp, duyệt một lần, bản tải Đơn vị và quyền địa bàn |
| D01, D02, D07 / AC-35 | `Dockerfile`, `docker-compose.yml`, `scripts/seed.ts`, `package-lock.json` | Seed lặp, build, kiểm tra Compose, npm audit |

Kiểm thử tích hợp tại `tests/api/approved-demo-release.test.ts`.

## TASK-034 — Spec 26

| Mã | Mã nguồn và bằng chứng |
|---|---|
| UI-01/02 | `login/page.tsx`, `LoginForm.tsx`, khung quản trị. Kiểm tra hai cấu hình runtime. |
| L05, UI-13–16 | API nộp phiếu, `SurveyResponse`, `useSurveyFormState`, các bước khảo sát. Kiểm tra gửi lại cùng mã và điều hướng bằng bàn phím. |
| L06, UI-07/09 | Service cấu hình, benchmark, tổng hợp và đề xuất. Kiểm tra căn cứ bằng báo cáo công bố, quyền xem thử và Word. |
| L07, UI-08/12 | Service danh mục và nhật ký. Kiểm tra quyền xem dự kiến đồng bộ, ngày giờ và màn rỗng. |
| L08, UI-03/04/06 | `survey-window.ts`, trang đợt, tiến độ và Phân tích. Kiểm tra lịch tương lai, QR đúng nguồn và giảm chiều cao vùng lọc dành cho điện thoại. |

## Spec 27 · TASK-035

| Mục | Cài đặt | Bằng chứng |
|---|---|---|
| D03, AC-42–43 | User, account-mail.service, email.service, instrumentation, AccountForm, SmtpDialog, rate-limit | tests/api/operations.test.ts, tests/api/approved-demo-release.test.ts, kiểm thử ba vai trò |
| D04, D06, D07, AC-44 | package-lock, next.config, layout, UnitSurveyActions, ProposalBasis, API users | build, lint, typecheck, audit, kiểm tra Word/Excel/ZIP |
| D05, AC-45 | api/health, lib/operations, scripts/snapshot.cjs, scripts/systemd | tests/api/operations.test.ts, buoc2-20261213/restore.log |
| H01–H04, AC-46 | survey/submit, survey-retry, useSurveyFormState, SurveyContainer, public-survey-data | survey-retry.test.ts, kiểm tra phát lại mã |
| H05–H08, AC-47 | db.ts, cluster.cjs, Dockerfile, docker-compose.yml, DEPLOY.md | ../../DOCS-KHAOSAT/05-tai-moi/ket-qua.html |

## 13/12/2026 • Hàng chờ email

AC-48 · Spec 29 · src/instrumentation.ts, src/lib/operations.ts · tests/mail-startup.test.ts, tests/api/operations.test.ts và bằng chứng 09-email.

## 13/12/2026 • Windows Server

AC-49 · Spec 30 · scripts/windows · DOCS-KHAOSAT/10-windows.

## 13/12/2026 • Chốt A01–C03

AC-50 · Spec 31 · scripts/seed.ts, campaigns/overview, CampaignActions, report-archive, survey/receipt, scripts/windows · tests/api/release31.test.ts.
