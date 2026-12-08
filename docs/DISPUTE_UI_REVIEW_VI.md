# Giao diện tranh chấp và bước tiếp theo của booking

Popup chi tiết đã được làm lại theo hướng gọn và nhẹ hơn ở lượt tiếp theo. Xem [ảnh giao diện mới](dispute-ui-preview/redesign.html) và [ghi chú thiết kế](DISPUTE_POPUP_REDESIGN.md). Các ảnh bên dưới lưu bố cục của lượt triển khai ban đầu.

Các thay đổi được thực hiện sau khi fast-forward cả bốn repo tới `origin/main` ngày 07/12/2026. Những thay đổi có sẵn trong workspace được giữ lại; bản sao trước khi đồng bộ vẫn nằm trong stash `backup-before-main-dispute-ui-20261207` của frontend, backend và mobile.

| Repo | Main đã đồng bộ |
| --- | --- |
| MoveVN-FrontEnd | `d9c3aac` |
| MoveVN-Backend | `0675140` |
| MoveVN-Mobile | `44a38af` |
| MoveVN-Python | `98ac6d1` |

## Ảnh kiểm tra giao diện

Ảnh dùng dữ liệu kiểm thử độc lập:

- [Popup và đối chiếu ảnh](dispute-ui-preview/photo-comparison-desktop.png)
- [Phân chia mức đền bù](dispute-ui-preview/compensation-desktop.png)
- [Chọn booking kèm thông tin](dispute-ui-preview/booking-picker-desktop.png)
- [Nội dung hợp đồng trên điện thoại](dispute-ui-preview/contract-mobile.png)
- [Khung bước tiếp theo trên desktop](dispute-ui-preview/booking-next-step-desktop.png)
- [Hợp đồng và khung bước tiếp theo trên điện thoại](dispute-ui-preview/booking-next-step-mobile.png)

## Hành vi giao diện

1. Chi tiết tranh chấp mở bằng popup ở giữa màn hình. Desktop có hai cột để đối chiếu hồ sơ và thao tác xử lý; điện thoại có nút đi nhanh tới hồ sơ, ảnh và phản hồi. Popup giữ tiêu đề, có cuộn bên trong, đóng bằng Escape và giữ focus bàn phím. Khi đang gửi thao tác, không thể đóng nhầm hồ sơ.
2. Danh sách chọn booking hiển thị mã đơn, tên xe và ngày/giờ nhận–trả. Khi chọn, người dùng thấy thêm thời điểm đặt đơn, địa điểm nhận xe và biển số nếu API có trả về.
3. Phần hợp đồng tải dữ liệu thật theo booking. Staff/Admin có thể xem nội dung và tải PDF; khách/chủ xe tiếp tục dùng cơ chế PIN hiện có. Tranh chấp chỉ mở hợp đồng để đọc. Nếu tải lỗi, giao diện có thông báo và nút thử lại. Trên điện thoại, danh sách hợp đồng xếp các thông tin thành từng khối dễ đọc; logo trong nội dung hợp đồng không chồng lên tiêu đề.
4. Biên bản nhận/trả hiển thị cạnh nhau trên desktop, gồm km, nhiên liệu/pin, tình trạng và xác nhận. Ảnh được đối chiếu theo góc chụp, có phóng to và chuyển ảnh. API tranh chấp giữ `photoCategory`; ảnh cũ không có nhãn nằm trong nhóm chưa phân loại.
5. Staff phải bấm **Tiếp nhận xử lý**, Admin phải bấm **Tiếp nhận hồ sơ (Admin)** thành công trước khi điền kết quả, tỷ lệ đền bù hoặc yêu cầu bằng chứng. Admin cũng phải tiếp nhận trước khi đóng hồ sơ. Backend kiểm tra điều kiện này cho cả tranh chấp và phạt nguội. Chuyển lên Admin hoặc có cờ `AdminManaged` chưa được tính là tiếp nhận. Nhật ký tiếp nhận gắn với đúng tài khoản Admin, giữ hiệu lực khi tải lại trang và sau khi nhận đủ bằng chứng. Tiếp nhận giữ nguyên nhân viên phụ trách ban đầu và yêu cầu bằng chứng đang chờ.
6. Booking làm nổi khung hợp đồng sau khi đặt cọc, chuyển sang check-in khi cả hai bên đã ký, rồi chuyển sang check-out khi chuyến đi bắt đầu. Khung hết sáng khi bước hoàn tất hoặc đơn kết thúc. Đơn bị hạn chế không hiển thị gợi ý thao tác tiếp tục.

## Quy tắc chia mức đền bù

- Nhập tổng chi phí bằng số nguyên VND, tối đa 1.000.000.000.000 VND.
- Tỷ lệ khách thuê và chủ xe từ 0 đến 100%, tối đa hai chữ số thập phân; tổng bằng 100%. Đổi một bên tự tính phần còn lại.
- Khách chịu = tổng chi phí × tỷ lệ khách, làm tròn đến VND gần nhất; chủ chịu phần còn lại để tổng tiền luôn chính xác.
- Nếu hướng thanh toán là khách → chủ, khoản chuyển là phần khách chịu. Nếu hướng thanh toán là chủ → khách, khoản chuyển là phần chủ chịu. Giao diện ghi rõ số tiền chuyển trước khi gửi.
- Ví dụ tổng 1.000.001 VND, khách 70%, chủ 30%: khách chịu 700.001 VND, chủ chịu 300.000 VND.
- Backend tự tính lại khoản chuyển, lưu tổng chi phí/tỷ lệ và ghi vào lịch sử. Hai bên xem lại được sau khi mở hồ sơ.
- Client cũ gửi số tiền mà chưa có tỷ lệ vẫn giữ cách xử lý cũ. MoveVN tiếp tục ghi nhận đề xuất và xác nhận giữa hai bên theo luồng hiện có.

## Triển khai

Backend bổ sung migration `20261207000100_AddDisputeCompensationAllocation`, thêm ba cột nullable vào `Disputes`:

| Cột | Kiểu |
| --- | --- |
| `compensation_total_amount` | `numeric(18,0)` |
| `customer_responsibility_percent` | `numeric(5,2)` |
| `owner_responsibility_percent` | `numeric(5,2)` |

Đã áp dụng trực tiếp migration này ngày 07/12/2026 vào database đang cấu hình trong `.env` backend theo yêu cầu. File SQL rời đã được xóa. Lệnh cập nhật đã chạy từ `MoveVN-Backend/src/MoveVN.Infrastructure`:

```powershell
dotnet ef database update 20261207000100_AddDisputeCompensationAllocation --project . --startup-project ../MoveVN.Api --configuration Release --no-build -- --allow-remote
```

## Kiểm tra

Các lệnh chạy từ repo tương ứng:

```powershell
# Frontend
npm run build
npm run i18n:check
npx playwright test --config=playwright.dispute-workflow.config.ts
node --test tests/notificationConnection.test.mjs tests/realtimeBookings.test.mjs

# Backend
dotnet test tests/MoveVN.Tests/MoveVN.Tests.csproj -c Release --filter "FullyQualifiedName~Dispute|FullyQualifiedName~TrafficFine"
```

Playwright dùng API giả lập độc lập, chạy Chrome desktop/light và điện thoại/dark. Bộ kiểm tra bao gồm bốn vai trò, popup/hợp đồng lồng nhau, so sánh ảnh, phục hồi sau lỗi, nhận xử lý, xác nhận hai bên, tỷ lệ và làm nổi bật các bước booking. Không gửi quyết định hoặc giao dịch thật.

Lượt cập nhật Admin: **84/84 kịch bản giao diện đã qua** trên desktop/light và điện thoại/dark: lượt đầy đủ qua 80, bốn lượt còn lại qua khi chạy lại bằng một worker sau khi sửa tên trường trong bài kiểm thử và phục hồi hai phiên trình duyệt bị đóng. Bao gồm khóa trước tiếp nhận, lỗi tiếp nhận không mở khóa, tải lại trang, nhật ký của Admin khác, yêu cầu bằng chứng đang chờ và duyệt chứng từ phạt nguội. Build production, kiểm tra TypeScript và bản dịch Việt/Anh qua; ESLint không có lỗi trong các phần mới/sửa, `TrafficFinePanel` giữ hai cảnh báo Fast Refresh có sẵn. Kết quả lượt kiểm tra nằm tại `test-results/dispute-workflow`. Bộ kiểm thử Node cho kết nối thông báo/booking ở lượt trước: **8/8 qua**; bài kiểm tra cập nhật hồ sơ khi giữ bản nháp ở lượt trước cũng qua **8 lượt lặp** trên desktop/điện thoại.

Kết nối thông báo dùng chung một lần khởi tạo khi nhiều thành phần cùng mở nó, giữ kết nối đang tự khôi phục và đổi kết nối khi đổi tài khoản. Các kiểm thử riêng xác minh khởi tạo đồng thời, khôi phục sau lỗi và chuyển tiếp thông báo tới hồ sơ/booking; tránh mất cập nhật khi trang khởi tạo hai lần trong React.

Backend kiểm tra lưu/đọc tỷ lệ, tính tiền VND, dữ liệu không hợp lệ, quyền staff, ảnh theo góc chụp, SQL migration và luồng tranh chấp/phạt nguội. Bài kiểm tra đồng thời với PostgreSQL cần môi trường riêng và được đánh dấu skip khi chưa có.

Lượt backend cuối: **234 passed, 1 skipped**. Kiểm tra thêm điều kiện tiếp nhận của Admin, đúng tài khoản, tiếp nhận lặp không gửi thông báo lại, giữ yêu cầu bằng chứng và các thao tác xác minh/từ chối/duyệt chứng từ phạt nguội. Đã đọc lại schema database sau khi áp dụng migration: ba cột nullable có đúng kiểu và precision/scale; migration được ghi nhận đã áp dụng và không còn migration chờ.

Mobile đã đồng bộ main và các bản dịch liên quan, đồng thời giữ các khóa riêng trên main. Kiểm tra bản dịch Việt/Anh qua. `npm run typecheck` của app native hiện còn lỗi từ main tại `AssistantRentalField.tsx` (giá trị ngày có thể undefined) và module `parse5` chưa có trong bộ dependency đang cài. Sáu thay đổi giao diện ở trên thuộc ứng dụng web và giao diện web trên điện thoại.
