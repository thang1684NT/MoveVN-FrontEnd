import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import { shiftDate, validateReportFilters, vietnamToday } from "@/features/reporting/reportUtils";
import type { ReportCatalog, ReportDefinition, ReportForm, ReportJobStatus, ReportRangeMode, ReportSchedule } from "./types";

const t = (key: string, vars?: Record<string, string | number>) => i18n.t(key, { ns: "reporting", ...vars });
function translated<T extends string>(keys: Record<T, string>): Record<T, string> {
  const result = {} as Record<T, string>;
  (Object.entries(keys) as [T, string][]).forEach(([code, key]) => {
    Object.defineProperty(result, code, { get: () => t(key), enumerable: true });
  });
  return result;
}
export const rangeLabels: Record<ReportRangeMode, string> = translated({
  custom: "reportUtils.rangeLabels.custom", last7days: "reportUtils.rangeLabels.last7days", last30days: "reportUtils.rangeLabels.last30days", previousWeek: "reportUtils.rangeLabels.previousWeek", previousMonth: "reportUtils.rangeLabels.previousMonth",
});
export const statusLabels: Record<ReportJobStatus, string> = translated({
  Pending: "reportUtils.statusLabels.Pending", Processing: "reportUtils.statusLabels.Processing", Completed: "reportUtils.statusLabels.Completed", Failed: "reportUtils.statusLabels.Failed", Cancelled: "reportUtils.statusLabels.Cancelled",
});
export function defaultReportForm(): ReportForm {
  return { name: t("reportUtils.defaultReportName"), definition: { kind: "bookings", rangeMode: "last30days", granularity: "day", keyword: "", status: "", onlyWithoutBookings: false, columns: [] } };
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
  if (!form.name.trim() || form.name.trim().length > 100) return t("reportUtils.validation.nameLength");
  const kind = catalog.kinds.find(x => x.id === form.definition.kind);
  if (!kind) return t("reportUtils.validation.kindRequired");
  if (kind.columns.length && form.definition.columns.length === 0) return t("reportUtils.validation.columnRequired");
  return validateReportFilters({ ...resolveRange(form.definition), granularity: form.definition.granularity });
}
export function scheduleDescription(schedule: Pick<ReportSchedule, "frequency" | "day" | "hour">) {
  const weekday = t(`reportUtils.schedule.weekdays.${schedule.day}`);
  const day = schedule.frequency === "monthly" ? t("reportUtils.schedule.monthlyDay", { day: schedule.day }) : t("reportUtils.schedule.weekday", { weekday });
  return t("reportUtils.schedule.text", { day, time: `${String(schedule.hour).padStart(2, "0")}:00` });
}
export const reportTimestamp = (value?: string | null) => value
  ? new Date(value).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
