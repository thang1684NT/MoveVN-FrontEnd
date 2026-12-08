# Cập nhật hồ sơ tranh chấp

Các mục mở/đóng trong popup dùng cùng kiểu tiêu đề, biểu tượng, mũi tên và trạng thái mở. Phần nội dung vẫn cuộn trong `.dispute-detail-scroll`; đầu và cuối popup giữ nguyên vị trí.

Biên bản được ghi là **Biên bản check-in** và **Biên bản check-out**. Giao diện không thêm mã số hoặc phiên bản vào tên biên bản. Khi chọn tham chiếu biên bản, ngày lập giúp phân biệt các bản ghi.

Nút **Tải PDF hồ sơ** ở cuối popup gọi `GET /api/disputes/{id}/pdf`. API áp dụng quyền xem hồ sơ hiện có. PDF lấy dữ liệu đã lưu, gồm mô tả, phương án, số tiền tham khảo, xác nhận của hai bên, lựa chọn liên hệ cơ quan chức năng, biên bản, liên kết bằng chứng và lịch sử xử lý.

Ô **Liên hệ cơ quan chức năng nếu không đạt thỏa thuận** là lựa chọn không bắt buộc khi Staff hoặc Admin ghi nhận phương án. Lựa chọn được lưu trong hồ sơ và đưa vào PDF. Bên có nhu cầu chủ động liên hệ cơ quan có thẩm quyền.

## Quy trình bàn giao

1. Staff phụ trách tiếp nhận hồ sơ.
2. Đối chiếu tài liệu, yêu cầu và chờ bằng chứng cần thiết.
3. Bấm **Ghi nhận kết quả xử lý** để lưu phương án và gửi cho hai bên.
4. Nếu đã trao đổi nhưng chưa thống nhất, mở **Chuyển Admin**, nhập lý do và chọn xác nhận **Đã trao đổi phương án nhưng hai bên chưa đạt thỏa thuận**.
5. Xác nhận bàn giao. Phương án của Staff được giữ lại; Admin phải tiếp nhận trước khi thao tác xử lý.

API từ chối bàn giao hồ sơ chưa có phương án, ngày ghi nhận phương án hoặc đang ở trạng thái trước `DecisionIssued`. Staff phải là người phụ trách và gửi `agreementFailed: true`. Khách thuê/chủ xe chỉ có thể đề nghị Admin xem xét sau khi đã có phương án được ghi nhận.

## Backend

Migration `20261207000200_AddDisputeAuthorityContact` thêm cột boolean `contact_authorities_if_unresolved`, mặc định `false` cho hồ sơ hiện có. Cần áp dụng migration rồi khởi động lại backend với bản build mới. API chỉ tự áp dụng migration nếu cấu hình `DB_AUTO_MIGRATE` được bật; production còn chịu điều kiện `DB_AUTO_MIGRATE_ALLOW_PRODUCTION` hiện có.

Nếu áp dụng bằng EF CLI, chạy trong thư mục `MoveVN-Backend`:

```powershell
dotnet ef database update --project src/MoveVN.Infrastructure --startup-project src/MoveVN.Api
```

Không có bước chuyển tiền hoặc tự gửi hồ sơ tới cơ quan chức năng.
