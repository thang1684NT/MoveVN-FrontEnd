# Các bước hợp đồng, nhận xe và trả xe

Web và mobile hiển thị cùng ba bước tại chi tiết booking của khách thuê và chủ xe. Khung đang thực hiện có viền vàng sáng dần/tắt dần theo chu kỳ 2,4 giây. Khung hoàn tất chuyển xanh, bước chưa tới giữ màu trung tính. Khi người dùng bật giảm chuyển động, viền vàng giữ tĩnh.

| Bước | Khi bắt đầu | Khi chuyển xanh | Trạng thái bên ngoài |
| --- | --- | --- | --- |
| Ký hợp đồng | Booking đã đặt cọc | Hợp đồng hiệu lực, đủ chữ ký khách và chủ xe | Chờ hai bên ký, chờ khách ký hoặc chờ chủ xe ký |
| Check-in | Hoàn tất ký hợp đồng | Khách đã xác nhận biên bản và nhận xe | Chờ giờ nhận xe, chờ lập biên bản, chờ khách xác nhận, cần lập lại |
| Check-out | Đã nhận xe | Hoàn tất biên bản, phụ phí và xác nhận nhận lại xe | Chờ lập biên bản, chờ khách xác nhận, chờ thanh toán, chờ nhận tiền, chờ nhận lại xe |

Booking đã hủy hoặc bị từ chối không có khung nhấp sáng. Các bước đã hoàn tất được giữ làm lịch sử; hồ sơ bị hạn chế không tự mở thao tác mới. Dữ liệu hợp đồng tải lỗi giữ bước hợp đồng và cho phép thử lại trong phần hợp đồng, không tự chuyển sang check-in.

## Thứ tự check-out

1. Chủ xe kiểm tra xe, nhập phụ phí nếu có rồi gửi biên bản.
2. Khách xem biên bản, giờ trả xe và phụ phí, sau đó xác nhận và chọn phương thức thanh toán.
3. Phụ phí thanh toán qua ví phải được thu thành công. Nếu trả trực tiếp, chủ xe phải ghi chú và xác nhận đã nhận đủ tiền. Việc chọn trả trực tiếp chưa được tính là đã thanh toán.
4. Chỉ khi không còn phụ phí đang chờ xác nhận/chưa thanh toán/chờ nhận tiền thì nút xác nhận nhận lại xe mới mở. Chủ xe bấm bước này riêng để hoàn tất booking.

Không phát sinh phụ phí thì bỏ qua yêu cầu nhận tiền. Phụ phí đã được thanh toán, miễn hoặc hủy không bị thu lại. Ví thiếu tiền giữ booking ở bước thanh toán. Khi cập nhật lỗi, giữ ghi chú đã nhập và tải lại phiên bản biên bản trước khi người dùng chủ động thử lại.

Backend kiểm tra cùng điều kiện khi gọi API nhận xe trực tiếp. Tác vụ tự xác nhận nhận lại xe cũng bỏ qua booking còn phụ phí. Lọc các booking này trước giới hạn số lượng trong mỗi đợt chạy để đơn cũ chưa thanh toán không chặn các đơn khác đã đủ điều kiện.

## Xác minh

- Backend: kiểm tra các loại phí trả trễ/vượt km/vệ sinh/khử mùi/tùy chọn; các trạng thái chưa thu và đã thu; không thu lại phí; thiếu biên bản; tranh chấp; quyền thực hiện; tác vụ quá hạn và giới hạn mỗi đợt.
- Web: kiểm tra hai vai trò, desktop sáng và điện thoại tối; chuyển khung theo chữ ký/check-in/check-out; nút nhận xe trước/sau nhận tiền; không có phí; ví thiếu tiền; lỗi cập nhật và thử lại; chế độ giảm chuyển động.
- Mobile: kiểm tra luật và nhãn đồng nhất với web, render thành phần khi chữ ký cập nhật, trạng thái nút, giữ ghi chú khi lỗi. Xem trước thành phần khung thật qua React Native Web tại 390px ở chế độ sáng/tối, dữ liệu giả lập.
- Android: 8 tình huống đạt trên máy ảo Pixel 6 qua Expo Go 58, dùng màn hình booking thật với API giả lập: hai vai trò ở bước hợp đồng/check-in, không phụ phí, lỗi nhận tiền và thử lại, hoàn tất nhận xe, giao diện sáng/tối. Nhánh lỗi giữ ghi chú và khóa nhận xe; sau khi thử lại thành công mới mở nhận xe. Ảnh và báo cáo được lưu trong `MoveVN-Mobile/test-results/native-booking/`. Bật giảm chuyển động trong lúc tự động kiểm tra cây giao diện Android.

Chạy kiểm thử web bằng `npx playwright test --config=playwright.booking-phases.config.ts`.

Kiểm tra TypeScript toàn mobile đã đạt sau khi tách phần tính lịch thuê thành hàm dùng UTC và cài dependency CMS `parse5` đúng phiên bản đã khai báo. Bundle Hermes Android và iOS đã xuất thành công bằng Expo; đây là bundle JavaScript, chưa phải bộ cài APK/IPA phát hành.

Nhóm 15 file kiểm thử liên quan tới booking, nhập ngày thuê và nội dung CMS đạt 171 ca. Kiểm thử thành phần còn xác minh hướng dẫn check-in chờ ký hợp đồng, không báo đã có thể nhận xe khi chữ ký chưa đủ. Lượt kiểm thử toàn mobile còn lỗi riêng ở các bộ test trợ lý, thông báo, xem ảnh và bản đồ; kết quả nhóm booking không có nghĩa toàn bộ test của app đều đạt. Một kiểm thử backend yêu cầu PostgreSQL được bỏ qua khi môi trường chưa bật cấu hình tương ứng.

Báo cáo toàn mobile được ghi tại `MoveVN-Mobile/test-results/mobile-full-suite.json`: 959 test đạt, 4 test thất bại; ngoài ra 5 file test không nạp được do môi trường kiểm thử đang nhập module native của Expo/React Native trực tiếp. Các test thất bại còn lại thuộc trợ lý chọn xe và hợp đồng JavaScript của bản đồ theo dõi, ngoài phần tiến trình booking.
