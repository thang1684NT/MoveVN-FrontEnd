import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";

const NS = "support";
const t = (key: string, vars?: Record<string, string>) => i18n.t(key, { ns: NS, ...vars });

export function qualityTimestamp(value?: string | null) {
  return value ? new Intl.DateTimeFormat(getFormatLocale(), { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)) : t("ticketQuality.notRecorded");
}
export function qualityDuration(value: number | null) {
  if (value == null) return "—";
  const formatted = value.toLocaleString(getFormatLocale(), { maximumFractionDigits: 1 });
  if (value < 60) return t("ticketQuality.durationMinutes", { value: formatted });
  return t("ticketQuality.durationHours", { value: formatted });
}
export function qualityNumber(value: number | null, suffix = "") {
  return value == null ? "—" : value.toLocaleString(getFormatLocale(), { maximumFractionDigits: 1 }) + suffix;
}
