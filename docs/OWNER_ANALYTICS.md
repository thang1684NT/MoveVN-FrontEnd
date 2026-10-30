# Thống kê đội xe

Vai trò **Chủ xe** → **Thống kê đội xe**, hoặc vào `/owner`. Trang dùng API Owner Analytics, độc lập với báo cáo toàn nền tảng của Admin/Staff.

Chọn 7/30/90 ngày, tháng này/tháng trước hoặc khoảng ngày tối đa 366 ngày. Có lọc từng xe, nhóm ngày/tuần/tháng, bảng xếp hạng và phân trang bảng xe. Các KPI và top 5 tính trên toàn bộ bộ lọc, không theo trang bảng.

**Thu nhập qua ví** là giao dịch đã ghi nhận theo ngày giao dịch. **Giá trị chuyến hoàn tất** theo ngày hoàn tất, không phải lợi nhuận. Chi tiết cách tính nằm trong mục **Cách tính số liệu & lưu ý** và `MoveVN-Backend/docs/OWNER_ANALYTICS.md`.

**Xuất Excel** tải file `.xlsx` của toàn bộ xe khớp bộ lọc, bao gồm thông tin kỳ, định nghĩa, tổng quan, xu hướng và hiệu quả từng xe.

Kiểm tra: `npm run check`, `npm run build`; Playwright `owner-analytics.spec.ts` bao phủ máy tính và khung nhìn điện thoại với API giả lập. Không cần thêm thư viện frontend.
