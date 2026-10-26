import { createContext, useContext } from "react";
import { BarChart3, CalendarCheck, Car, Headphones, Heart, IdCard, Scale, ShieldCheck, TicketPercent, UserRound, Wallet, type LucideIcon } from "lucide-react";

type MemberScope = { role: "Customer" | "Owner"; icon: LucideIcon; label: string; topics: string[] };
export const MemberContext = createContext<MemberScope | null>(null);
export const useMemberScope = () => useContext(MemberContext);

export function memberDomain(path: string): Omit<MemberScope, "role"> {
  if (/violations/.test(path)) return { icon: ShieldCheck, label: "An toàn & tin cậy", topics: ["Tài khoản", "Tin đăng xe", "Đơn thuê"] };
  if (/support-ticket/.test(path)) return { icon: Headphones, label: "Trung tâm hỗ trợ", topics: ["Yêu cầu hỗ trợ", "Trao đổi", "Tiến trình xử lý"] };
  if (/dispute/.test(path)) return { icon: Scale, label: "Hỗ trợ chuyến thuê", topics: ["Hồ sơ tranh chấp", "Bằng chứng", "Kết quả xử lý"] };
  if (/wallet|bank/.test(path)) return { icon: Wallet, label: "Ví & thanh toán", topics: ["Tài khoản", "Giao dịch", "Thông tin thanh toán"] };
  if (/verification|cccd|license/.test(path)) return { icon: IdCard, label: "Xác minh tài khoản", topics: ["Thông tin cá nhân", "Giấy tờ", "Trạng thái xác minh"] };
  if (/favorites/.test(path)) return { icon: Heart, label: "Lựa chọn của bạn", topics: ["Xe đã lưu", "Thông tin xe", "Lên kế hoạch chuyến đi"] };
  if (/promotion|voucher/.test(path)) return { icon: TicketPercent, label: "Ưu đãi MoveVN", topics: ["Mã ưu đãi", "Điều kiện áp dụng", "Thời gian sử dụng"] };
  if (/statistics/.test(path) || path === "/owner") return { icon: BarChart3, label: "Góc nhìn chủ xe", topics: ["Đội xe", "Đơn thuê", "Hiệu quả khai thác"] };
  if (/calendar/.test(path)) return { icon: CalendarCheck, label: "Lịch đội xe", topics: ["Lịch thuê", "Giao xe", "Nhận lại xe"] };
  if (/vehicle/.test(path)) return { icon: Car, label: "Quản lý xe", topics: ["Thông tin xe", "Hồ sơ", "Trạng thái đăng tải"] };
  if (/booking/.test(path)) return { icon: CalendarCheck, label: "Chuyến thuê MoveVN", topics: ["Lịch trình", "Thông tin xe", "Trạng thái chuyến thuê"] };
  if (/account|password/.test(path)) return { icon: UserRound, label: "Tài khoản của bạn", topics: ["Hồ sơ", "Xác minh", "Bảo mật"] };
  return { icon: Car, label: "Hành trình của bạn", topics: ["Chuyến thuê", "Xe yêu thích", "Ưu đãi"] };
}
