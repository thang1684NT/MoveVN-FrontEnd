import { shiftDate, validateReportFilters, vietnamToday } from "@/features/reporting/reportUtils";
import type { ReportCatalog, ReportDefinition, ReportForm, ReportJobStatus, ReportRangeMode, ReportSchedule } from "./types";

export const rangeLabels: Record<ReportRangeMode, string> = {
  custom: "Khoảng ngày tùy chọn", last7days: "7 ngày gần nhất", last30days: "30 ngày gần nhất", previousWeek: "Tuần trước", previousMonth: "Tháng trước",
};
export const statusLabels: Record<ReportJobStatus, string> = { Pending: "Đang chờ", Processing: "Đang tạo file", Completed: "Hoàn thành", Failed: "Thất bại", Cancelled: "Đã hủy" };
export function defaultReportForm(): ReportForm {
  return { name: "Báo cáo booking", definition: { kind: "bookings", rangeMode: "last30days", granularity: "day", keyword: "", status: "", onlyWithoutBookings: false, columns: [] } };
}
export function resolveRange(definition: ReportDefinition) {
  const today = vietnamToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const weekStart = shiftDate(today, -weekday);
  switch (definition.rangeMode) {
    case "custom": return { fromDate: definition.fromDate || "", toDate: definition.toDate || "" };
    case "last7days": return { fromDate: shiftDate(today, -6), toDate: today };
    case "last30days": return { fromDate: shiftDate(today, -29), toDate: today };
    case "previousWeek": return { fromDate: shiftDate(weekStart, -7), toDate: shiftDate(weekStart, -1) };
    case "previousMonth": { const end = shiftDate(monthStart, -1); return { fromDate: `${end.slice(0, 7)}-01`, toDate: end }; }
  }
}
export function validateReportForm(form: ReportForm, catalog: ReportCatalog) {
  if (!form.name.trim() || form.name.trim().length > 100) return "Tên báo cáo phải có từ 1 đến 100 ký tự.";
  const kind = catalog.kinds.find(x => x.id === form.definition.kind);
  if (!kind) return "Vui lòng chọn loại báo cáo.";
  if (kind.columns.length && form.definition.columns.length === 0) return "Vui lòng chọn ít nhất một cột xuất.";
  return validateReportFilters({ ...resolveRange(form.definition), granularity: form.definition.granularity });
}
export function scheduleDescription(schedule: Pick<ReportSchedule, "frequency" | "day" | "hour">) {
  const day = schedule.frequency === "monthly" ? `Ngày ${schedule.day} mỗi tháng`
    : `${schedule.day === 7 ? "Chủ nhật" : `Thứ ${schedule.day + 1}`} hàng tuần`;
  return `${day} · ${String(schedule.hour).padStart(2, "0")}:00 (giờ Việt Nam)`;
}
export const reportTimestamp = (value?: string | null) => value
  ? new Date(value).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
