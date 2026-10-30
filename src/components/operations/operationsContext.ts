import { createContext, useContext } from "react";
import { Activity, Banknote, BellRing, BookOpenText, Bot, CalendarCheck, CarFront, ChartNoAxesCombined, Coins, FileClock, FileText, IdCard, LifeBuoy, Megaphone, Scale, Settings2, ShieldCheck, TicketPercent, UsersRound, type LucideIcon } from "lucide-react";

export type OperationsScope = { role: "Admin" | "Staff"; label: string; icon: LucideIcon; topics: string[] };
export const OperationsContext = createContext<OperationsScope | null>(null);
export const useOperationsScope = () => useContext(OperationsContext);

export function operationsDomain(path: string): Omit<OperationsScope, "role"> {
  if (path.includes("violations")) return { label: "An toàn & tin cậy", icon: ShieldCheck, topics: ["Tài khoản", "Tin đăng xe", "Booking"] };
  if (path.includes("support-tickets")) return { label: "Hỗ trợ & chăm sóc", icon: LifeBuoy, topics: ["Yêu cầu hỗ trợ", "Phân công xử lý", "Nội dung trao đổi"] };
  if (path.includes("disputes")) return { label: "Xác minh & giải quyết", icon: Scale, topics: ["Hồ sơ tranh chấp", "Bằng chứng", "Kết luận xử lý"] };
  if (path.includes("reports")) return { label: "Báo cáo & phân tích", icon: ChartNoAxesCombined, topics: ["Kỳ báo cáo", "Phạm vi dữ liệu", "Xuất báo cáo"] };
  if (path.includes("bookings")) return { label: "Điều phối chuyến thuê", icon: CalendarCheck, topics: ["Trạng thái booking", "Thanh toán", "Biên bản nhận trả"] };
  if (/withdrawals|wallets|finance/.test(path)) return { label: "Kiểm soát tài chính", icon: Banknote, topics: ["Giao dịch", "Đối soát", "Lịch sử xử lý"] };
  if (path.includes("auth-activities")) return { label: "An toàn tài khoản", icon: ShieldCheck, topics: ["Đăng nhập", "Phiên truy cập", "Lịch sử hoạt động"] };
  if (path.includes("audit-logs")) return { label: "Truy vết hệ thống", icon: FileClock, topics: ["Người thực hiện", "Nội dung thay đổi", "Thời điểm"] };
  if (path.includes("users")) return { label: "Quản lý tài khoản", icon: UsersRound, topics: ["Thông tin tài khoản", "Vai trò", "Lịch sử hoạt động"] };
  if (/driver-license-verifications|national-id-verifications/.test(path)) return { label: "Xác minh danh tính", icon: IdCard, topics: ["Thông tin hồ sơ", "Giấy tờ xác minh", "Kết quả xử lý"] };
  if (/moderation|vehicle-documents|vehicle-listings/.test(path)) return { label: "Kiểm duyệt phương tiện", icon: ShieldCheck, topics: ["Hồ sơ xe", "Tin đăng", "Lịch sử xác minh"] };
  if (/pricing|fee-rules|areas/.test(path)) return { label: "Cấu hình giá & phạm vi", icon: Coins, topics: ["Điều kiện áp dụng", "Quy tắc", "Hiệu lực"] };
  if (path.includes("promotions")) return { label: "Chương trình khuyến mãi", icon: TicketPercent, topics: ["Điều kiện sử dụng", "Ngân sách", "Thời gian áp dụng"] };
  if (path.includes("banners")) return { label: "Nội dung quảng bá", icon: Megaphone, topics: ["Hình ảnh", "Vị trí hiển thị", "Lịch hiển thị"] };
  if (/broadcast|notification-logs/.test(path)) return { label: "Thông báo & truyền thông", icon: BellRing, topics: ["Nội dung", "Người nhận", "Lịch sử gửi"] };
  if (path.includes("cms-pages")) return { label: "Quản trị nội dung", icon: BookOpenText, topics: ["Nội dung trang", "Hiển thị", "Xuất bản"] };
  if (path.includes("ai-system")) return { label: "Vận hành trợ lý", icon: Bot, topics: ["Cấu hình", "Dữ liệu", "Hoạt động hệ thống"] };
  if (path.includes("system-config")) return { label: "Cấu hình hệ thống", icon: Settings2, topics: ["Thông số", "Giá trị", "Lưu thay đổi"] };
  if (/vehicles|vehicle-|variants|license-classes|posts/.test(path)) return { label: "Quản lý phương tiện", icon: CarFront, topics: ["Thông tin xe", "Danh mục", "Tình trạng hiển thị"] };
  if (path.includes("account")) return { label: "Hồ sơ nhân sự", icon: IdCard, topics: ["Thông tin cá nhân", "Bảo mật", "Phiên truy cập"] };
  if (path.includes("chat")) return { label: "Trao đổi & hỗ trợ", icon: FileText, topics: ["Hội thoại", "Nội dung", "Ngữ cảnh hỗ trợ"] };
  return { label: "Trung tâm điều hành", icon: Activity, topics: ["Tổng quan hệ thống", "Công việc cần xử lý", "Hoạt động gần đây"] };
}
