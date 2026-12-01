# Các vòng loading còn chờ duyệt

Phạm vi: frontend web MoveVN, ngày 01/12/2026.

Đã đổi **94 vị trí dùng LoadingSpinner trong 71 file** sang người đi xe máy tím. Vùng nội dung dùng bản lớn; 35 vị trí trong nút hoặc nhãn nhỏ dùng bản thu gọn. `ScooterLoading` và `LoadingSpinner` dùng chung `ScooterIllustration`.

Còn **69 vòng xoay riêng trong 45 file**, giữ nguyên để duyệt: 43 icon `Loader2`, 23 icon `RefreshCw` và 3 vòng CSS. Trong nhóm CSS có `Loading.tsx` chưa tìm thấy nơi dùng trong `src`.

## Danh sách theo chức năng

| Nhóm | Số vòng | Số file |
| --- | ---: | ---: |
| Tìm xe | 6 | 3 |
| Chat và trợ lý | 9 | 5 |
| Thông báo | 3 | 2 |
| Quản lý xe | 17 | 7 |
| Theo dõi hành trình | 8 | 3 |
| Tài khoản và xác minh | 4 | 4 |
| Khuyến mãi | 2 | 2 |
| Báo cáo và thống kê | 6 | 5 |
| Hỗ trợ và vi phạm | 4 | 4 |
| Hệ thống và vận hành | 7 | 7 |
| Công tắc và component cũ | 3 | 3 |
| Tổng | 69 | 45 |

## Vị trí chi tiết

### Tìm xe

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Tải xe nổi bật trang chủ | 1 | [HomePage.tsx](../src/pages/public/HomePage.tsx), dòng 791 |
| Tìm xe bằng AI và trạng thái tìm kiếm | 4 | [VehicleListPage.tsx](../src/pages/public/VehicleListPage.tsx), dòng 1572, 1578, 1647, 1751 |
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

### Khuyến mãi

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Nhận voucher | 1 | [CustomerVoucherHuntPage.tsx](../src/pages/customer/CustomerVoucherHuntPage.tsx), dòng 273 |
| Tạo yêu cầu khuyến mãi | 1 | [OwnerPromotionsPage.tsx](../src/pages/owner/OwnerPromotionsPage.tsx), dòng 541 |

### Báo cáo và thống kê

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Làm mới báo cáo và tải số liệu | 2 | [StatisticalReportsPage.tsx](../src/pages/reports/StatisticalReportsPage.tsx), dòng 99, 115 |
| Trạng thái đang xử lý xuất báo cáo | 1 | [ReportCenterPage.tsx](../src/pages/reports/ReportCenterPage.tsx), dòng 213 |
| Làm mới phân tích chủ xe | 1 | [OwnerAnalyticsPage.tsx](../src/features/ownerAnalytics/OwnerAnalyticsPage.tsx), dòng 138 |
| Làm mới dashboard quản trị | 1 | [AdminDashboardAnalyticsPage.tsx](../src/pages/admin/AdminDashboardAnalyticsPage.tsx), dòng 150 |
| Làm mới thống kê người dùng | 1 | [AdminUserStatisticsPanel.tsx](../src/features/admin/components/AdminUserStatisticsPanel.tsx), dòng 235 |

### Hỗ trợ và vi phạm

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Tải ảnh đính kèm yêu cầu hỗ trợ | 1 | [SupportTicketAttachmentInput.tsx](../src/features/supportTickets/components/SupportTicketAttachmentInput.tsx), dòng 96 |
| Làm mới danh sách yêu cầu hỗ trợ | 1 | [UserSupportTicketListPage.tsx](../src/features/supportTickets/UserSupportTicketListPage.tsx), dòng 61 |
| Làm mới hàng đợi kiểm soát chất lượng | 1 | [QualityQueue.tsx](../src/features/supportQuality/components/QualityQueue.tsx), dòng 26 |
| Làm mới danh sách vi phạm | 1 | [ViolationListPage.tsx](../src/features/violations/ViolationListPage.tsx), dòng 35 |

### Hệ thống và vận hành

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Làm mới dữ liệu vận hành | 1 | [OperationsDashboardUi.tsx](../src/features/operations/OperationsDashboardUi.tsx), dòng 39 |
| Làm mới cấu hình triển khai trợ lý | 1 | [AssistantRolloutPanel.tsx](../src/features/assistant/AssistantRolloutPanel.tsx), dòng 262 |
| Làm mới cấu hình AI | 1 | [AdminAiSystemPage.tsx](../src/pages/admin/AdminAiSystemPage.tsx), dòng 371 |
| Làm mới cấu hình hệ thống | 1 | [AdminSystemConfigPage.tsx](../src/pages/admin/AdminSystemConfigPage.tsx), dòng 337 |
| Tạo lại embedding bài viết | 1 | [AdminCmsPagesPage.tsx](../src/pages/admin/AdminCmsPagesPage.tsx), dòng 329 |
| Tải ảnh banner | 1 | [AdminBannersPage.tsx](../src/pages/admin/AdminBannersPage.tsx), dòng 700 |
| Làm mới trang tổng quan chủ xe | 1 | [OwnerHomePage.tsx](../src/pages/owner/OwnerHomePage.tsx), dòng 81 |

### Công tắc và component cũ

| Chức năng | Số vòng | File và dòng |
| --- | ---: | --- |
| Đổi trạng thái bật tắt | 1 | [ActiveToggle.tsx](../src/components/common/ActiveToggle.tsx), dòng 71 |
| Đổi trạng thái người dùng | 1 | [UserStatusToggle.tsx](../src/components/common/UserStatusToggle.tsx), dòng 48 |
| Component vòng tròn cũ, chưa có nơi dùng trong src | 1 | [Loading.tsx](../src/components/common/Loading.tsx), dòng 8 |

## Các lựa chọn khi duyệt

- Màn đang tải nội dung có thể dùng bản xe máy lớn.
- Nút gửi, lưu, OCR, tải ảnh và ô gợi ý địa chỉ cần bản nhỏ phù hợp khoảng trống.
- Icon `RefreshCw` còn thể hiện hành động làm mới hoặc tạo lại chỉ mục; có thể giữ biểu tượng này hoặc đổi riêng phần trạng thái đang xử lý.
- `Loading.tsx` chưa có nơi dùng nên không ảnh hưởng giao diện hiện tại.

Danh sách chỉ tính vòng xoay; không tính skeleton, dấu chấm chờ hoặc dòng chữ tải dữ liệu.

## Kiểm tra thay đổi LoadingSpinner

- TypeScript và đối chiếu khóa tiếng Việt/Anh: đạt.
- Build production: đạt; Vite còn cảnh báo bundle lớn ở các phần hiện có của ứng dụng.
- Giao diện component thật trên desktop, điện thoại và chế độ tối: đạt; nút không bị tràn và giữ trạng thái khóa khi đang xử lý.
- Chế độ giảm chuyển động: dừng animation.
- 6 bài kiểm tra có sẵn về phân trang và thao tác xe yêu thích trên desktop/điện thoại: đạt.
