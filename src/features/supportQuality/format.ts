import i18n from "@/i18n";

const NS = "support";
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: NS, defaultValue });

export function qualityTimestamp(value?: string | null) {
  return value ? new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)) : t("ticketQuality.notRecorded", "Chưa ghi nhận");
}
export function qualityDuration(value: number | null) {
  if (value == null) return "—";
  const formatted = value.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  if (value < 60) return i18n.t("ticketQuality.durationMinutes", { ns: NS, defaultValue: `${formatted} phút`, value: formatted });
  return i18n.t("ticketQuality.durationHours", { ns: NS, defaultValue: `${formatted} giờ`, value: formatted });
}
export function qualityNumber(value: number | null, suffix = "") {
  return value == null ? "—" : value.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + suffix;
}
