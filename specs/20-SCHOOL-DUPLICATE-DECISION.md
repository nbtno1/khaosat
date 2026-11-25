# 20. Trường thẩm tra và chốt phiếu nghi trùng

Quyết định mới của người phụ trách: Trường xử lý và chốt. Cục có quyền kiểm tra và sửa quyết định đã chốt. Phần này thay quy tắc phê duyệt nghi trùng của Spec 19. Quyền xác minh của đơn vị sẽ được đặc tả riêng nếu đưa vào vận hành.

| Vai trò | Quyền về nghi trùng |
|---|---|
| Trường | Xem hồ sơ đối chiếu tối thiểu của nhóm từ hai phiếu cùng đợt. Chốt tính hoặc loại từng phiếu với lý do. Xem lịch sử sau khi chốt |
| Cục | Xem, đối chiếu, chốt khi cần và sửa quyết định đã chốt, bắt buộc có lý do mới |
| Đơn vị | Xem thống kê trong phạm vi địa bàn. Không xem hồ sơ phiếu và không chốt |

Căn cứ ghép nhóm không đổi. Phiếu đến trước có thể đã được tính tự động; đây không phải quyết định thẩm tra. Trường có thể chốt cả phiếu đến trước nếu thuộc nhóm nghi trùng. Lưu lịch sử và phiên bản quyết định cùng lúc với thay đổi trạng thái. Phiếu đã được cán bộ chốt chỉ Cục có thể sửa. Nếu phiên bản màn hình đã cũ, yêu cầu tải lại. Chưa đủ căn cứ thì giữ trạng thái hiện tại.

## Tác động

- DB thêm trường revision (mặc định 0) và lịch sử quyết định (mặc định rỗng) trên phiếu. Không migration xóa dữ liệu. Phiếu đã có reviewedAt trước đổi quyền được coi là đã chốt, không bịa lịch sử cũ.
- API trả DTO giới hạn cho Trường theo ca; giữ nguyên phạm vi API phiếu gốc. PATCH kiểm quyền ở máy chủ, yêu cầu nhóm hợp lệ, lý do và phiên bản, trả trạng thái mới. Đơn vị không được truy cập GET ca/PATCH.
- UI Trường có việc chờ chốt và lịch sử. Cục thấy quyết định trước và hành động sửa. Một cặp minh họa có thể thêm vào DB demo riêng.
- Nghiệm thu: Trường chốt và xem lại; Trường không sửa lần hai; Cục sửa, thấy cả hai mốc; đơn vị bị từ chối; yêu cầu cũ và lỗi nhóm không tác động phiếu; kiểm tra build, lint, typecheck và giao diện.
