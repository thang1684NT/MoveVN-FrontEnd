# Phản hồi đánh giá trên web

Nhánh: `feature/de180783-owner-operations`, dùng cùng backend đã có migration `AddReviewReplies`.

## Mở và test

1. Chuẩn bị booking Completed đã có đánh giá của khách và chủ xe.
2. Chủ xe: **Yêu cầu thuê → Chi tiết → Đánh giá booking → đánh giá của khách thuê → Phản hồi đánh giá**.
3. Khách thuê: **Đơn thuê → Chi tiết → Đánh giá booking → đánh giá của chủ xe → Phản hồi đánh giá**.
4. Có thể trả lời từ **hồ sơ công khai của chính mình → Đánh giá nhận được**. Chủ xe cũng có thể trả lời ở trang chi tiết xe.
5. Gửi, tải lại và sửa phản hồi. Phản hồi xuất hiện cùng đánh giá gốc, giữ nguyên điểm sao. Người ngoài chỉ được xem.
6. Kiểm tra tài khoản viết đánh giá nhận thông báo; bấm thông báo mở booking tương ứng.

Mỗi đánh giá có một phản hồi chính thức, nội dung 1–1000 ký tự. Nút gửi bị khóa khi trống/đang gửi. Hủy không lưu; lỗi mạng giữ bản nháp để thử lại. Nếu phản hồi đã thay đổi ở tab khác, API báo tải lại trang trước khi sửa tiếp. Chỉ người nhận đánh giá với vai trò Customer/Owner mới thấy thao tác; backend kiểm tra lại quyền.

Hiển thị tên/avatar người phản hồi, ngày theo múi giờ Việt Nam và nhãn đã chỉnh sửa. Văn bản được escape bởi React. Giao diện dùng chung cho booking, trang xe và hồ sơ, hỗ trợ giao diện tối và màn hình hẹp.

## Kiểm chứng

```powershell
npm.cmd run build
npx.cmd playwright test --config playwright.review-reply.config.ts
```

Build đạt; 48 kiểm thử giao diện đạt trên desktop và màn hình điện thoại giả lập, gồm kiểm thử hồi quy hồ sơ công khai. Bộ Playwright dùng API giả lập; cần test thêm thông báo và dữ liệu thật sau khi áp dụng migration backend. Kiểm tra ảnh giao diện tối ở `test-results/review-reply-dark-profile-*/review-reply-dark.png`.

Lint các component/service mới và phần hồ sơ/booking được sửa đạt. `VehicleDetailPage.tsx` có các lỗi lint từ trước liên quan import/biến chưa dùng và kiểu `any`; không thay đổi các phần đó trong chức năng này.
