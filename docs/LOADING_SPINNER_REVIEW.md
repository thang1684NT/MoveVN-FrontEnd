# Các vòng loading còn chờ duyệt

Phạm vi: frontend web MoveVN, ngày 01/12/2026.

Đợt đầu đã gom **94 vị trí dùng LoadingSpinner trong 71 file** về loading dùng chung. Sau đợt rà soát Cao và Vừa, vùng chờ nội dung lớn dùng xe máy tím; nút, ô nhập và nhãn nhỏ dùng vòng tròn CSS đơn giản. `ScooterLoading` và `LoadingSpinner` dạng `section` dùng chung `ScooterIllustration`; dạng `inline` không dựng hình xe.

Mốc Git trước đợt bổ sung: nhánh `feat/shared-scooter-loading`, commit `9ee4f8c`.

## Các nhóm đã được duyệt và thay bổ sung

| Nhóm | Số vòng riêng đã thay |
| --- | ---: |
| Tìm kiếm AI trên trang danh sách xe | 4 |
| Khuyến mãi | 2 |
| Báo cáo và thống kê | 6 |
| Hỗ trợ và vi phạm | 4 |
| Hệ thống và vận hành | 7 |
| Tổng | 23 |

Đã sửa 23 vòng riêng trong 19 file để dùng component chung. Nút Làm mới thống kê dashboard và cấu hình hệ thống dùng loading của Button, không chèn thêm icon đang xoay. Icon làm mới thông thường trở lại khi tải xong.

## Điều chỉnh Cao và Vừa đã hoàn tất

- Danh sách xe phân biệt lỗi tải dữ liệu với kết quả rỗng. Khi lỗi, hiển thị thông báo và nút Thử lại. Tìm kiếm AI cũng có thể thử lại đúng yêu cầu đã lỗi.
- Lần tải danh sách đầu tiên chỉ có một xe máy ở vùng nội dung. Khi đổi bộ lọc hoặc sắp xếp, giữ danh sách hiện có, làm mờ và tạm khóa thao tác trên các thẻ cho đến khi có kết quả mới; chỉ báo tải nhỏ nằm cạnh cụm Danh sách/Bản đồ.
- Trong chế độ bản đồ, cột **Xe trên bản đồ** dùng xe máy khi tải dữ liệu lần đầu. Khi tải lại, giữ các xe và vị trí cũ, tạm khóa các thẻ ở cột danh sách và hiện spinner nhỏ ở đầu cột. Lỗi tải bản đồ có nút Thử lại riêng.
- Dashboard chủ xe dùng skeleton cho hiện trạng đội xe, danh sách đơn và cảnh báo tài chính, không dựng nhiều hình xe cùng lúc.
- Loading trong nút và nhãn nhỏ dùng một phần tử vòng tròn CSS, giữ kích thước icon và hỗ trợ giảm chuyển động.

Còn **46 vòng xoay riêng trong 26 file**, giữ nguyên để duyệt: 35 icon `Loader2`, 8 icon `RefreshCw` và 3 vòng CSS. Trong nhóm CSS có `Loading.tsx` chưa tìm thấy nơi dùng trong `src`.

## Danh sách theo chức năng

| Nhóm | Số vòng | Số file |
| --- | ---: | ---: |
| Tìm xe | 2 | 2 |
| Chat và trợ lý | 9 | 5 |
| Thông báo | 3 | 2 |
| Quản lý xe | 17 | 7 |
| Theo dõi hành trình | 8 | 3 |
| Tài khoản và xác minh | 4 | 4 |
| Công tắc và component cũ | 3 | 3 |
| Tổng | 46 | 26 |

## Vị trí chi tiết

### Tìm xe

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Tải xe nổi bật trang chủ | 1 | [HomePage.tsx](../src/pages/public/HomePage.tsx), dòng 791 |
| Gợi ý địa chỉ | 1 | [AddressAutocomplete.tsx](../src/features/locations/components/AddressAutocomplete.tsx), dòng 159 |

### Chat và trợ lý

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Xác nhận đặt hoặc hủy đơn trong chat | 1 | [AssistantBookingCards.tsx](../src/components/chat/AssistantBookingCards.tsx), dòng 107 |
| Lịch sử, tin nhắn, chuyển nhân viên và gửi tin | 4 | [AssistantWidget.tsx](../src/components/chat/AssistantWidget.tsx), dòng 387, 397, 418, 422 |
| Tải thẻ đặt xe trong chat | 1 | [BookingFunnel.tsx](../src/components/chat/BookingFunnel.tsx), dòng 161 |
| Tải ảnh tin nhắn | 1 | [ChatImage.tsx](../src/features/chat/components/ChatImage.tsx), dòng 36 |
| Làm mới hội thoại và gửi tin | 2 | [ChatPage.tsx](../src/pages/chat/ChatPage.tsx), dòng 432, 497 |

### Thông báo

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Tải thông báo và đánh dấu đã đọc | 2 | [NotificationMenu.tsx](../src/components/layout/NotificationMenu.tsx), dòng 174, 179 |
| Tải hộp thông báo | 1 | [NotificationsPage.tsx](../src/pages/account/NotificationsPage.tsx), dòng 182 |

### Quản lý xe

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| OCR, tải ảnh và gửi form tạo xe | 4 | [CreateVehicleModal.tsx](../src/features/admin/components/CreateVehicleModal.tsx), dòng 486, 498, 747, 798 |
| Tải dữ liệu, OCR, ảnh và gửi form sửa xe | 4 | [EditVehicleModal.tsx](../src/features/admin/components/EditVehicleModal.tsx), dòng 471, 635, 859, 911 |
| Tạo lại chỉ mục xe hàng loạt, từng dòng và chi tiết | 3 | [VehicleModerationPage.tsx](../src/features/vehicles/components/VehicleModerationPage.tsx), dòng 1074, 1192, 1402 |
| AI viết mô tả tiếng Việt | 1 | [VehicleDescriptionField.tsx](../src/features/vehicles/components/VehicleDescriptionField.tsx), dòng 65 |
| Dịch mô tả tiếng Anh | 1 | [VehicleDescriptionEnField.tsx](../src/features/vehicles/components/VehicleDescriptionEnField.tsx), dòng 73 |
| Xác minh và gửi đăng ký xe | 2 | [OwnerVehicleAddPage.tsx](../src/pages/owner/OwnerVehicleAddPage.tsx), dòng 783, 821 |
| Lưu lịch chặn và xóa xe | 2 | [OwnerVehicleDetailPage.tsx](../src/pages/owner/OwnerVehicleDetailPage.tsx), dòng 513, 868 |

### Theo dõi hành trình

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Tải vị trí và cập nhật theo dõi đơn | 2 | [OwnerBookingTrackingPage.tsx](../src/pages/owner/OwnerBookingTrackingPage.tsx), dòng 209, 251 |
| Tải bản đồ, địa chỉ, vị trí và đồng bộ đội xe | 5 | [OwnerFleetTrackingPage.tsx](../src/pages/owner/OwnerFleetTrackingPage.tsx), dòng 217, 289, 352, 475, 515 |
| Tải dữ liệu phát lại hành trình | 1 | [BookingPlaybackView.tsx](../src/features/tracking/components/BookingPlaybackView.tsx), dòng 661 |

### Tài khoản và xác minh

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Lưu hồ sơ | 1 | [ProfilePage.tsx](../src/pages/account/ProfilePage.tsx), dòng 190 |
| Tải hồ sơ đăng ký chủ xe | 1 | [OwnerPendingPage.tsx](../src/pages/customer/OwnerPendingPage.tsx), dòng 16 |
| Tải hồ sơ giấy phép lái xe | 1 | [DriverLicenseModerationPage.tsx](../src/features/driverLicenses/components/DriverLicenseModerationPage.tsx), dòng 516 |
| Tải hồ sơ căn cước | 1 | [NationalIdModerationPage.tsx](../src/features/owner/components/NationalIdModerationPage.tsx), dòng 357 |

### Công tắc và component cũ

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Đổi trạng thái bật tắt | 1 | [ActiveToggle.tsx](../src/components/common/ActiveToggle.tsx), dòng 71 |
| Đổi trạng thái người dùng | 1 | [UserStatusToggle.tsx](../src/components/common/UserStatusToggle.tsx), dòng 48 |
| Component vòng tròn cũ, chưa có nơi dùng trong src | 1 | [Loading.tsx](../src/components/common/Loading.tsx), dòng 8 |

## Các lựa chọn khi duyệt

- Màn đang tải nội dung có thể dùng bản xe máy lớn.
- Nút gửi, lưu, OCR, tải ảnh và ô gợi ý địa chỉ nên dùng vòng tròn nhỏ thay vì hình xe thu nhỏ.
- Icon `RefreshCw` còn thể hiện hành động làm mới hoặc tạo lại chỉ mục; có thể giữ biểu tượng này hoặc đổi riêng phần trạng thái đang xử lý.
- `Loading.tsx` chưa có nơi dùng nên không ảnh hưởng giao diện hiện tại.

Danh sách chỉ tính vòng xoay; không tính skeleton, dấu chấm chờ hoặc dòng chữ tải dữ liệu.

## Kiểm tra thay đổi LoadingSpinner

- TypeScript và đối chiếu khóa tiếng Việt/Anh: đạt.
- Build production: đạt; Vite còn cảnh báo bundle lớn ở các phần hiện có của ứng dụng.
- Giao diện component thật trên desktop, điện thoại và chế độ tối: đạt; nút không bị tràn và giữ trạng thái khóa khi đang xử lý.
- Chế độ giảm chuyển động: dừng animation.
- 6 bài kiểm tra có sẵn về phân trang và thao tác xe yêu thích trên desktop/điện thoại: đạt.
- Đợt bổ sung: 26 kiểm tra về báo cáo, thống kê người dùng và dashboard vận hành đạt. 16 kiểm tra chất lượng hỗ trợ đạt khi đặt locale trình duyệt `vi-VN`; file kiểm tra này dùng nhãn tiếng Việt nhưng không tự đặt ngôn ngữ.
- Kiểm tra trực tiếp dashboard thống kê, dashboard vận hành và tải ảnh hỗ trợ: trạng thái tải kết thúc đúng, nút không có hai chỉ báo đồng thời; các nút hiện dùng vòng tròn nhỏ.
- Đợt Cao và Vừa: 12 kiểm tra danh sách xe trên desktop/mobile đạt, gồm tải đầu, giữ và khóa kết quả cũ khi tải lại, lỗi và thử lại, kết quả rỗng, phản hồi bị hủy, thử lại tìm kiếm AI và quay về tìm kiếm thường sau lỗi AI. 6 kiểm tra hồi quy xe yêu thích đạt.
- Kiểm tra dashboard chủ xe trên desktop/mobile tối: dùng skeleton, không còn xe máy ở các khối tải, tải lại thành công và không tràn ngang. Kiểm tra component nút/nhãn ở ba chế độ desktop, mobile và tối có giảm chuyển động: đạt.
- 6 kiểm tra cột Xe trên bản đồ trên desktop/mobile đạt: xe máy xuất hiện ngay trong cột khi chờ dữ liệu, tải lại giữ các xe trước đó, xử lý lỗi và thử lại, phản hồi cũ không ghi đè bộ lọc mới.
