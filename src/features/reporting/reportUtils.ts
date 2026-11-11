import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { ReportFilters } from "./types";

type NumberFormatter = { format: (value: number) => string };
const numberFormatter = (options?: Intl.NumberFormatOptions): NumberFormatter => ({
  format: (value: number) => new Intl.NumberFormat(getFormatLocale(), options).format(value),
});
export const numberFormat = numberFormatter();
export const moneyFormat = numberFormatter({ style: "currency", currency: "VND", maximumFractionDigits: 0 });
export const compactFormat = numberFormatter({ notation: "compact", maximumFractionDigits: 1 });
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
  return value ? new Date(value).toLocaleString(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" }) : "—";
}
export function safeReportUrl(value?: string) {
  if (!value) return undefined;
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : undefined; }
  catch { return undefined; }
}
const t = (key: string) => i18n.t(key, { ns: "reporting" });
export function validateReportFilters(filters: ReportFilters) {
  if (!filters.fromDate || !filters.toDate) return t("reportUtils.validation.fromToRequired");
  if (filters.fromDate > filters.toDate) return t("reportUtils.validation.startBeforeEnd");
  if (filters.fromDate < "2000-01-01") return t("reportUtils.validation.startFrom2000");
  if (filters.toDate > vietnamToday()) return t("reportUtils.validation.endNotFuture");
  const days = (Date.parse(`${filters.toDate}T00:00:00Z`) - Date.parse(`${filters.fromDate}T00:00:00Z`)) / 86400000 + 1;
  if (!Number.isFinite(days)) return t("reportUtils.validation.invalidDate");
  if (days > 366) return t("reportUtils.validation.maxDays");
  return null;
}
// Build label records with getters so lookups resolve in the active language at render time.
function translated<T extends string>(keys: Record<T, string>): Record<T, string> {
  const result = {} as Record<T, string>;
  (Object.entries(keys) as [T, string][]).forEach(([code, key]) => {
    Object.defineProperty(result, code, { get: () => t(key), enumerable: true });
  });
  return result;
}
const reportLabelKeys: Record<string, string> = {
  Pending: "reportUtils.reportLabels.Pending", Approved: "reportUtils.reportLabels.Approved", DepositPaid: "reportUtils.reportLabels.DepositPaid", Confirmed: "reportUtils.reportLabels.Confirmed",
  InProgress: "reportUtils.reportLabels.InProgress", Completed: "reportUtils.reportLabels.Completed", Cancelled: "reportUtils.reportLabels.Cancelled", Rejected: "reportUtils.reportLabels.Rejected",
  Car: "reportUtils.reportLabels.Car", Motorbike: "reportUtils.reportLabels.Motorbike", Unknown: "reportUtils.reportLabels.Unknown", Open: "reportUtils.reportLabels.Open", Resolved: "reportUtils.reportLabels.Resolved", Closed: "reportUtils.reportLabels.Closed",
  Low: "reportUtils.reportLabels.Low", Normal: "reportUtils.reportLabels.Normal", High: "reportUtils.reportLabels.High", Urgent: "reportUtils.reportLabels.Urgent", Booking: "reportUtils.reportLabels.Booking",
  Payment: "reportUtils.reportLabels.Payment", Vehicle: "reportUtils.reportLabels.Vehicle", Account: "reportUtils.reportLabels.Account", Other: "reportUtils.reportLabels.Other",
  AwaitingEvidence: "reportUtils.reportLabels.AwaitingEvidence", UnderReview: "reportUtils.reportLabels.UnderReview", Escalated: "reportUtils.reportLabels.Escalated",
  AwaitingAcceptance: "reportUtils.reportLabels.AwaitingAcceptance", AwaitingExternalSettlement: "reportUtils.reportLabels.AwaitingExternalSettlement",
};
export const reportLabels: Record<string, string> = translated(reportLabelKeys);
export const bookingReportLabels: Record<string, string> = translated({
  ...reportLabelKeys, Pending: "reportUtils.bookingReportLabels.Pending", InProgress: "reportUtils.bookingReportLabels.InProgress",
});
export const vehicleReportLabels: Record<string, string> = translated({
  Pending: "reportUtils.vehicleReportLabels.Pending", Approved: "reportUtils.vehicleReportLabels.Approved", Rejected: "reportUtils.vehicleReportLabels.Rejected", Hidden: "reportUtils.vehicleReportLabels.Hidden",
});
