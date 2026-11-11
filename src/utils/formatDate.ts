import i18n from "@/i18n";

export function formatDate(value: string | number | Date, locale = "vi-VN") {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatVietnameseDateTime(value?: string | null) {
  if (!value?.trim()) return i18n.t("common:noTime");
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return i18n.t("common:noTime");
  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
}
