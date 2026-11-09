import i18n from "@/i18n";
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
// Nhãn gốc tiếng Việt dùng làm defaultValue để các trang staff/admin dùng chung vẫn giữ nguyên văn bản vi.
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: "owner", defaultValue });

export const reportLabels: Record<string, string> = {
  Pending: t("analytics.reportLabels.Pending", "Chờ phản hồi"), Approved: t("analytics.reportLabels.Approved", "Đã duyệt"), DepositPaid: t("analytics.reportLabels.DepositPaid", "Đã đặt cọc"), Confirmed: t("analytics.reportLabels.Confirmed", "Đã xác nhận"),
  InProgress: t("analytics.reportLabels.InProgress", "Đang thực hiện"), Completed: t("analytics.reportLabels.Completed", "Hoàn tất"), Cancelled: t("analytics.reportLabels.Cancelled", "Đã hủy"), Rejected: t("analytics.reportLabels.Rejected", "Từ chối"),
  Car: t("analytics.reportLabels.Car", "Ô tô"), Motorbike: t("analytics.reportLabels.Motorbike", "Xe máy"), Unknown: t("analytics.reportLabels.Unknown", "Không xác định"), Open: t("analytics.reportLabels.Open", "Đang mở"), Resolved: t("analytics.reportLabels.Resolved", "Đã xử lý"), Closed: t("analytics.reportLabels.Closed", "Đã đóng"),
  Low: t("analytics.reportLabels.Low", "Thấp"), Normal: t("analytics.reportLabels.Normal", "Bình thường"), High: t("analytics.reportLabels.High", "Cao"), Urgent: t("analytics.reportLabels.Urgent", "Khẩn cấp"), Booking: t("analytics.reportLabels.Booking", "Đặt xe"),
  Payment: t("analytics.reportLabels.Payment", "Thanh toán"), Vehicle: t("analytics.reportLabels.Vehicle", "Xe / Chủ xe"), Account: t("analytics.reportLabels.Account", "Tài khoản"), Other: t("analytics.reportLabels.Other", "Khác"),
  AwaitingEvidence: t("analytics.reportLabels.AwaitingEvidence", "Chờ bằng chứng"), UnderReview: t("analytics.reportLabels.UnderReview", "Đang xem xét"), Escalated: t("analytics.reportLabels.Escalated", "Đã chuyển cấp"),
  AwaitingAcceptance: t("analytics.reportLabels.AwaitingAcceptance", "Chờ đồng thuận"), AwaitingExternalSettlement: t("analytics.reportLabels.AwaitingExternalSettlement", "Chờ thanh toán ngoài"),
};
export const bookingReportLabels: Record<string, string> = { ...reportLabels, Pending: "Chờ duyệt", InProgress: "Đang chạy" };
export const vehicleReportLabels: Record<string, string> = { Pending: t("analytics.vehicleReportLabels.Pending", "Chờ duyệt"), Approved: t("analytics.vehicleReportLabels.Approved", "Đã duyệt"), Rejected: t("analytics.vehicleReportLabels.Rejected", "Từ chối"), Hidden: t("analytics.vehicleReportLabels.Hidden", "Đã ẩn") };
