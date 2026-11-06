import { useTranslation } from "react-i18next";

export default function TableTimestamp({ value }: { value?: string | null }) {
  const { t } = useTranslation("common");
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return <span className="text-xs text-text-muted">{t("noTime")}</span>;
  }
  const day = date.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
  });
  const time = date.toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  return <time dateTime={date.toISOString()} title={`${day} ${time} (${t("vietnameseTime")})`} className="inline-flex flex-col gap-1 whitespace-nowrap tabular-nums">
    <span className="font-medium text-text-secondary dark:text-text-secondary">{day}</span>
    <span className="text-xs text-text-muted dark:text-text-muted">{time}</span>
  </time>;
}
