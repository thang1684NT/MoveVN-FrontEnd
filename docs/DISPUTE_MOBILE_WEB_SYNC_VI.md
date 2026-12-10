# Đồng bộ hồ sơ tranh chấp trên web và mobile

Mobile phục vụ khách thuê và chủ xe. Staff và Admin tiếp nhận, xử lý trên web. Hai phía dùng cùng nhãn tiếng Việt/Anh, cách mô tả tiến trình và điều kiện hiển thị nút phản hồi.

## Điều kiện thao tác

- Hồ sơ thường: chỉ mở chuyển Admin khi đang `DecisionIssued`, có nội dung phương án và thời điểm ghi nhận. Khách thuê/chủ xe phải thuộc đơn thuê; hồ sơ đã thuộc Admin không được chuyển lại.
- Staff phải tiếp nhận và lưu phương án, nhập lý do, xác nhận đã trao đổi nhưng chưa đạt thỏa thuận rồi mới bàn giao.
- Hồ sơ phạt nguội dùng kết quả xác minh riêng: chỉ mở chuyển Admin khi đã xác minh, khách phản đối trách nhiệm và hồ sơ không còn ở bước chờ bổ sung bằng chứng. Staff vẫn phải xác nhận đã trao đổi nhưng chưa đạt thỏa thuận.
- Admin phải tiếp nhận bằng chính tài khoản của mình trước khi ghi nhận phương án, yêu cầu bằng chứng hoặc đóng hồ sơ.
- Hồ sơ `Open`, `Investigating`, `NeedMoreEvidence` quá hạn chỉ được nhắc việc, giữ nguyên người phụ trách và trạng thái. Tự chuyển Admin chỉ còn áp dụng cho hồ sơ có phương án đầy đủ, đang chờ xác nhận hoặc quyết toán và đã quá hạn.

## Hiển thị

Tiến trình nêu người phụ trách, thời hạn, bước tiếp theo và bên còn phải phản hồi. Trạng thái xác nhận của khách thuê và chủ xe hiển thị riêng. Bằng chứng chỉ tính trong đợt yêu cầu hiện tại.

Mobile hiển thị tổng chi phí, tỷ lệ trách nhiệm và số tiền mỗi bên giống dữ liệu đã lưu trên web. Lựa chọn liên hệ cơ quan chức năng được hiển thị khi có trong phương án. Nút `Tải PDF hồ sơ` dùng cùng API có xác thực; mobile mở chia sẻ/lưu tài liệu của hệ điều hành.

Các nút gửi khóa trong khi chờ kết quả; lỗi cập nhật giữ bản nháp và lấy lại phiên bản hồ sơ để người dùng chủ động thử lại. Thông báo trên web hẹp chừa vị trí nút làm mới/đóng popup.

## Kiểm tra

- 89 kiểm thử backend cho tiếp nhận, bàn giao, quá hạn và phạt nguội.
- 100 kiểm thử giao diện web trên desktop sáng và màn hình điện thoại tối.
- 43 kiểm thử mobile cho màn hình chi tiết, phạt nguội, PDF và đối chiếu hành vi/nhãn với web.
- Web build thành công; kiểm tra bản dịch Việt/Anh thành công ở cả hai ứng dụng.
- Bản render mobile qua React Native Web được kiểm tra ở chiều rộng 390px, sáng/tối, dùng dữ liệu giả lập. Chưa xác minh chia sẻ PDF trên thiết bị Android/iOS thật.

Kiểm tra TypeScript toàn mobile còn lỗi ngoài mô-đun tranh chấp: `AssistantRentalField.tsx` truyền phần tử có thể `undefined` vào `Date.UTC`, và mô-đun CMS chưa tìm thấy dependency `parse5` trong môi trường hiện tại.
