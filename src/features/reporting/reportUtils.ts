import type { ReportFilters } from "./types";

export const numberFormat = new Intl.NumberFormat("vi-VN");
export const moneyFormat = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });
export const compactFormat = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });
export function vietnamToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
export function formatDate(date: string) { return date.split("-").reverse().join("/"); }
export function reportDateTime(value?: string) {
  return value ? new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }) : "—";
}
export function safeReportUrl(value?: string) {
  if (!value) return undefined;
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : undefined; }
  catch { return undefined; }
}
export function validateReportFilters(filters: ReportFilters) {
  if (!filters.fromDate || !filters.toDate) return "Vui lòng chọn đầy đủ ngày bắt đầu và kết thúc.";
  if (filters.fromDate > filters.toDate) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  if (filters.fromDate < "2000-01-01") return "Ngày bắt đầu phải từ năm 2000.";
  if (filters.toDate > vietnamToday()) return "Ngày kết thúc không được ở tương lai.";
  const days = (Date.parse(`${filters.toDate}T00:00:00Z`) - Date.parse(`${filters.fromDate}T00:00:00Z`)) / 86400000 + 1;
  if (!Number.isFinite(days)) return "Ngày không hợp lệ.";
  if (days > 366) return "Khoảng báo cáo tối đa 366 ngày.";
  return null;
}
export const reportLabels: Record<string, string> = {
  Pending: "Chờ phản hồi", Approved: "Đã duyệt", DepositPaid: "Đã đặt cọc", Confirmed: "Đã xác nhận",
  InProgress: "Đang thực hiện", Completed: "Hoàn tất", Cancelled: "Đã hủy", Rejected: "Từ chối",
  Car: "Ô tô", Motorbike: "Xe máy", Unknown: "Không xác định", Open: "Đang mở", Resolved: "Đã xử lý", Closed: "Đã đóng",
  Low: "Thấp", Normal: "Bình thường", High: "Cao", Urgent: "Khẩn cấp", Booking: "Đặt xe",
  Payment: "Thanh toán", Vehicle: "Xe / Chủ xe", Account: "Tài khoản", Other: "Khác",
  AwaitingEvidence: "Chờ bằng chứng", UnderReview: "Đang xem xét", Escalated: "Đã chuyển cấp",
  AwaitingAcceptance: "Chờ đồng thuận", AwaitingExternalSettlement: "Chờ thanh toán ngoài",
};
export const bookingReportLabels: Record<string, string> = { ...reportLabels, Pending: "Chờ duyệt", InProgress: "Đang chạy" };
export const vehicleReportLabels: Record<string, string> = { Pending: "Chờ duyệt", Approved: "Đã duyệt", Rejected: "Từ chối", Hidden: "Đã ẩn" };
