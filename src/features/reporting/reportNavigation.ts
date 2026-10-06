import { CalendarCheck, Car, LayoutDashboard, LifeBuoy, Users } from "lucide-react";

export const reportSections = [
  { id: "overview", path: "", label: "Tổng quan kinh doanh", icon: LayoutDashboard, description: "Theo dõi kết quả kinh doanh, so sánh kỳ trước và xuất số liệu theo khoảng thời gian." },
  { id: "bookings", path: "/bookings", label: "Booking", icon: CalendarCheck, description: "Thống kê trạng thái, tra cứu lịch sử booking và xem hợp đồng, check-in/check-out." },
  { id: "vehicles", path: "/vehicles", label: "Xe & khai thác", icon: Car, description: "Theo dõi xe có booking theo ngày, số booking từng xe và xe chưa được đặt trong kỳ." },
  { id: "users", path: "/users", label: "Người dùng", icon: Users, description: "Thống kê tài khoản mới và lượt hoạt động của người dùng theo khoảng thời gian." },
  { id: "operations", path: "/operations", label: "Hỗ trợ & vận hành", icon: LifeBuoy, description: "Theo dõi yêu cầu hỗ trợ, tranh chấp và kết quả xử lý của nhân viên trong kỳ." },
] as const;

export type ReportSection = typeof reportSections[number]["id"];
