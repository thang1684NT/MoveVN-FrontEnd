# Kiểm thử điều phối tranh chấp: staff, người dùng và Admin

Mục tiêu: xác nhận quyền, trạng thái, bằng chứng, thông báo và thanh toán khớp nhau từ đầu đến cuối. Thực hiện trên môi trường test có booking, chứng từ và ví test.

## 1. Chạy bộ kiểm thử tự động

Trong PowerShell, chạy frontend:

```powershell
Set-Location 'C:\Users\ADMIN\Desktop\UI\MoveVN-FrontEnd'
npm run check
npm run i18n:check
npm run build
npx playwright test --config=playwright.dispute-workflow.config.ts --reporter="list,html"
```

Mở báo cáo sau khi lệnh test hoàn tất:

```powershell
npx playwright show-report
```

Cấu hình này có 54 ca theo bản hiện tại, chạy Chrome desktop và giao diện điện thoại. API được giả lập để kiểm tra thao tác, lỗi form, quyền hiển thị, cập nhật trực tiếp và giữ bản nháp. Ảnh và trace lỗi nằm trong `test-results/dispute-workflow`.

Chạy backend trong terminal khác:

```powershell
Set-Location 'C:\Users\ADMIN\Desktop\UI\MoveVN-Backend'
dotnet test tests/MoveVN.Tests/MoveVN.Tests.csproj -c Release --filter "FullyQualifiedName~Dispute|FullyQualifiedName~TrafficFine"
```

Kết quả đã xác minh cho bản hiện tại: 173 passed, 1 skipped khi chưa cấu hình PostgreSQL cho test. Đây là bộ kiểm thử nghiệp vụ bằng repository giả lập và database trong bộ nhớ, cộng với ca PostgreSQL có điều kiện ở bước 5.

## 2. Chạy ứng dụng với API thật

Dừng phiên backend cũ trong terminal đang chạy nó, rồi chạy lại mã mới. Kiểm tra cấu hình backend đang trỏ tới database của môi trường test.

Terminal backend:

```powershell
Set-Location 'C:\Users\ADMIN\Desktop\UI\MoveVN-Backend'
dotnet run --project src/MoveVN.Api/MoveVN.Api.csproj -c Release --launch-profile http
```

API theo profile hiện tại: `http://localhost:5171`. Swagger: `http://localhost:5171/swagger`.

Terminal frontend:

```powershell
Set-Location 'C:\Users\ADMIN\Desktop\UI\MoveVN-FrontEnd'
npm run dev
```

Frontend: `http://localhost:5173`. `VITE_API_BASE_URL` trong cấu hình frontend cần trỏ tới API test, ví dụ `http://localhost:5171`. Khi đổi biến này cần chạy lại frontend.

Chuẩn bị 5 tài khoản trong 5 profile trình duyệt riêng:

| Profile | Tài khoản | Mục đích |
| --- | --- | --- |
| Staff A | Chỉ có quyền Staff | Người nhận và xử lý hồ sơ |
| Staff B | Chỉ có quyền Staff | Kiểm tra chỉ xem và tranh nhận hồ sơ |
| Khách | Khách thuê của booking | Gửi bằng chứng, chấp nhận, xác nhận đã trả |
| Chủ xe | Chủ xe của booking | Gửi bằng chứng, chấp nhận, xác nhận đã nhận |
| Admin | Có quyền Admin | Tiếp quản và ra quyết định |

Các tab trong cùng profile dùng chung trạng thái đăng nhập. Dùng profile hoặc browser context riêng để kiểm thử nhiều người đồng thời.

Chuẩn bị vài booking test riêng, có khách và chủ xe đúng với hai tài khoản trên. Với luồng cơ bản, dùng booking `Completed` hoặc `Returned`, chọn loại vấn đề **Khác**. Với **Hư hại xe**, phải có biên bản trả xe và còn trong điều kiện thời hạn tạo tranh chấp. Một booking chỉ có một tranh chấp thường đang mở.

Ghi mã booking, mã tranh chấp, số dư ví và thời điểm bắt đầu cho mỗi kịch bản.

## 3. Kịch bản chính: staff xử lý đến khi hoàn tất

Để kiểm tra rõ việc xác nhận và quyết toán, chọn bồi thường **275.000đ**, phương thức **Thanh toán trực tiếp giữa hai bên**, không điều chỉnh phụ phí checkout trong kịch bản này.

| Bước | Người thao tác | Thao tác | Kết quả phải thấy |
| --- | --- | --- | --- |
| 1 | Khách hoặc chủ xe | Tạo tranh chấp loại Khác | `Open` — Mới mở |
| 2 | Staff A | Tiếp nhận xử lý | `Investigating`; Staff A phụ trách |
| 3 | Staff B | Mở cùng hồ sơ | Xem được, không có thao tác yêu cầu bằng chứng, ra kết quả hoặc chuyển Admin |
| 4 | Staff A | Yêu cầu bằng chứng từ cả hai bên | `NeedMoreEvidence`; mỗi bên nhận đúng yêu cầu |
| 5 | Khách | Gửi phản hồi | Vẫn `NeedMoreEvidence`; khách đã gửi, còn chờ chủ xe; staff chưa ra kết quả |
| 6 | Chủ xe | Gửi phản hồi | Về `Investigating`; staff có thể tiếp tục ra kết quả |
| 7 | Staff A | Ghi kết quả bồi thường 275.000đ trực tiếp | `DecisionIssued`; chờ cả hai bên chấp nhận |
| 8 | Khách | Chấp nhận kết quả | Vẫn chờ chủ xe; chưa đóng hồ sơ |
| 9 | Chủ xe | Chấp nhận kết quả | `AwaitingExternalSettlement` |
| 10 | Khách | Xác nhận đã thanh toán | Vẫn chờ chủ xe xác nhận đã nhận |
| 11 | Chủ xe | Xác nhận đã nhận tiền | `Resolved`; hồ sơ hoàn tất |

Đối chiếu thêm:

- Hai bên thấy đúng hướng bồi thường và số tiền ở kết quả.
- Trong kịch bản thanh toán trực tiếp này, không có giao dịch bồi thường qua ví cho hồ sơ.
- Nhật ký ghi đúng người, vai trò và hành động. Bấm lại không tạo xác nhận hoặc giao dịch lặp.
- Khi một bên phản hồi, hồ sơ đang mở ở bên liên quan cập nhật tiến trình; nội dung staff đang soạn được giữ.
- Với một hồ sơ khác chọn **Không phát sinh bồi thường**, khi cả hai bên chấp nhận thì hồ sơ hoàn tất, không cần bước xác nhận thanh toán trực tiếp.

## 4. Các nhánh phải kiểm tra thêm

### Admin tiếp quản

1. Dùng một hồ sơ khác đã giao Staff A.
2. Staff A chuyển Admin: để lý do trống phải bị chặn; nhập lý do rồi gửi.
3. Hồ sơ chuyển `Escalated`. Staff A và B chỉ theo dõi.
4. Admin mở hồ sơ: thấy lý do, người chuyển và thời gian ngay đầu. Trước khi tiếp nhận, phần kết quả, đền bù, yêu cầu bằng chứng và đóng hồ sơ phải bị khóa. Bấm **Tiếp nhận hồ sơ (Admin)** thành công mới được nhập; nếu lỗi vẫn phải khóa. Tải lại trang vẫn nhận đúng trạng thái tiếp nhận của tài khoản đó.
5. Admin yêu cầu **chỉ khách thuê** bổ sung: khách có form phản hồi, chủ xe thấy đang chờ khách.
6. Khách gửi xong: hồ sơ trở lại `Escalated`, tiếp tục thuộc Admin.
7. Admin ra quyết định có nội dung và căn cứ rõ ràng, không phải tiếp nhận lại sau phản hồi bằng chứng. Lặp lại bước khóa/tiếp nhận cho hồ sơ phạt nguội ở cả bước xác minh và duyệt chứng từ.

Quyết định Admin vẫn chờ hai bên đồng ý; nếu còn khoản thanh toán trực tiếp thì tiếp tục chờ xác nhận quyết toán. Staff cũ nhận thông báo tiếp quản/kết quả.

Lặp thêm một hồ sơ trong đó người dùng không đồng ý kết quả staff và chuyển Admin. Staff phụ trách phải nhận thông báo hồ sơ đã chuyển cấp.

### Quyền và đồng thời

- Staff A và B cùng mở một hồ sơ `Open` chưa được nhận rồi gần như đồng thời bấm tiếp nhận. Chỉ một người được gán; bên còn lại bị từ chối hoặc nhận yêu cầu tải lại.
- Sau khi A đã nhận, dùng token Staff B trong Swagger gọi thử API yêu cầu bằng chứng, ghi kết quả và chuyển Admin của đúng hồ sơ đó. Kỳ vọng `403`, hồ sơ và nhật ký không bị sửa.
- Sau khi Admin tiếp quản, lặp các request bằng token Staff A. Kỳ vọng bị chặn.
- Để một phiên mở hồ sơ cũ, phiên khác cập nhật rồi gửi thao tác từ phiên cũ. Hệ thống phải báo dữ liệu đã thay đổi và cho xem lại trạng thái; không ghi đè âm thầm.

### Bằng chứng theo từng đợt

- Gửi đủ phản hồi cho đợt 1, sau đó staff yêu cầu một đợt mới.
- Chỉ chủ xe gửi phản hồi ở đợt 2: vẫn phải chờ khách, dù khách đã gửi ở đợt 1.
- Yêu cầu chỉ chủ xe: khách không có form gửi cho yêu cầu đó.
- Staff chờ đủ phản hồi của đợt hiện tại mới ra kết quả. Admin có thể xem xét quyết định sớm và phải nhập căn cứ.

### Dữ liệu nhập và điều chỉnh phí

- Chọn hướng bồi thường nhưng bỏ trống tiền; thử `-1`, `1250.5`, `1000000000001`. Form phải chỉ ra trường sai trước khi gọi API ghi kết quả.
- Loại Thanh toán: thiếu ghi chú đề xuất điều chỉnh phải bị chặn. Booking cần có khoản thanh toán qua nền tảng phù hợp để tạo được loại hồ sơ này.
- Điều chỉnh checkout: thử phí âm/số lẻ cho phí trả trễ, vượt km và từng khoản bổ sung. Mỗi trường phải có lỗi tương ứng.
- Sửa biên bản từ phiên khác rồi gửi quyết định dùng phiên cũ: phải phát hiện phiên bản biên bản đã thay đổi.
- Khi kiểm tra hoàn chênh lệch phí, ghi số dư và ledger trước/sau. Điều chỉnh chỉ áp dụng theo quyết định có hiệu lực; không cộng khoản chênh lệch lần nữa vào bồi thường.

### Phạt nguội

- Dùng hồ sơ có biển số và thời điểm vi phạm khớp khoảng thuê; ảnh thông báo và chứng từ là dữ liệu test.
- Staff A nhận/xác minh; Staff B chỉ xem. Khách đồng ý trách nhiệm vẫn phải gửi chứng từ thanh toán.
- Với hình thức hoàn trả chủ xe: staff chỉ duyệt hoàn tất sau khi chủ xe xác nhận nhận đủ và chứng từ được kiểm tra.
- Từ chối chứng từ: khách có thể gửi lại, chứng từ cũ vẫn còn trong lịch sử.
- Chuyển Admin: giữ chứng từ, khóa thao tác staff, Admin tiếp tục xử lý.
- Hồ sơ phạt nguội không phát sinh trừ ví/cọc tự động.

### Mạng, gửi trùng và thông báo

- Giữ hồ sơ mở ở các profile; gửi phản hồi từ profile khác và kiểm tra cập nhật trực tiếp.
- Trong DevTools, bật Offline trước khi gửi. Khi lỗi, nội dung đang nhập vẫn còn; bật Online, làm mới trạng thái rồi gửi lại.
- Thử mạng chậm và bấm gửi hai lần: chỉ ghi một lần; đang gửi thì thao tác đóng bị khóa.
- Bằng chứng/xác nhận của hồ sơ đã giao A thông báo cho A, không gửi cho B. Khi hồ sơ thuộc Admin thì Admin nhận phần xử lý tiếp.
- Kiểm tra thông báo mở đúng hồ sơ dưới đường dẫn của vai trò đang nhận.
- Lỗi gửi thông báo sau khi lưu kết quả có bài test backend riêng: `NotificationFailure_DoesNotTurnARecordedDecisionIntoAFailedSubmission`.

## 5. Chạy ca PostgreSQL đang bị bỏ qua

Fixture yêu cầu đúng host `127.0.0.1` và database tên `booking_tests`. Tạo database test cục bộ này và dùng tài khoản có quyền tạo/xóa schema trong đó. Mỗi lượt test tạo schema riêng và dọn schema khi kết thúc.

Trong PowerShell, thay thông tin đăng nhập bằng tài khoản PostgreSQL test của bạn:

```powershell
Set-Location 'C:\Users\ADMIN\Desktop\UI\MoveVN-Backend'
$env:BOOKING_TEST_POSTGRES = 'Host=127.0.0.1;Port=5432;Database=booking_tests;Username=movevn_test;Password=mat_khau_test'
dotnet test tests/MoveVN.Tests/MoveVN.Tests.csproj -c Release --filter "FullyQualifiedName~Postgres_ConcurrentDisputeAndReturn_RejectsStaleBookingAndRollsBackDispute|FullyQualifiedName~Postgres_CheckoutAdjustmentFailure_RollsBackRealWalletLedgerAndReportTogether"
```

Hai ca này xác nhận trên PostgreSQL thật: thao tác tranh chấp/trả xe dùng dữ liệu cũ bị từ chối và rollback; lỗi giữa lúc hoàn chênh lệch phí không để ví, ledger, phí hoặc biên bản cập nhật dở dang. Kỳ vọng cả hai ca passed và không skipped.

## 6. Tiêu chí chốt

- Các ca tự động phù hợp đều passed; các ca PostgreSQL bắt buộc đã chạy được.
- Luồng chính và các nhánh Admin, quyền, bằng chứng theo đợt, phạt nguội đều đạt khi dùng API thật.
- Người thao tác, trạng thái trên giao diện, trạng thái API và nhật ký khớp nhau.
- Số dư/ledger đúng với phương thức thanh toán, số tiền và số lần quyết định có hiệu lực.
- Tái hiện được cùng kết quả trên desktop và giao diện điện thoại.

Ghi lại cho mỗi ca: mã booking, mã hồ sơ, vai trò, bước thao tác, kết quả mong đợi, kết quả thực tế và thời gian. Khi có lỗi, kèm ảnh hoặc trace cùng HTTP status để phân biệt lỗi quyền, dữ liệu cũ, cấu hình môi trường và lỗi nghiệp vụ.
