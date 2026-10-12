export function qualityTimestamp(value?: string | null) {
  return value ? new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)) : "Chưa ghi nhận";
}
export function qualityDuration(value: number | null) {
  if (value == null) return "—";
  if (value < 60) return `${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} phút`;
  return `${(value / 60).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ`;
}
export function qualityNumber(value: number | null, suffix = "") {
  return value == null ? "—" : value.toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + suffix;
}
