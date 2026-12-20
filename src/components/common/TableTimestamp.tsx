import { useTranslation } from "react-i18next";
import { formatVietnamDate, formatVietnamTime, parseUtcDate } from "@/utils/formatDate";

export default function TableTimestamp({ value }: { value?: string | null }) {
  const { t } = useTranslation("common");
  const date = parseUtcDate(value);
  if (!date) {
    return <span className="text-xs text-text-muted">{t("noTime")}</span>;
  }
  const day = formatVietnamDate(date);
  const time = formatVietnamTime(date);
  return <time dateTime={date.toISOString()} title={`${time} · ${day} (${t("vietnameseTime")})`} className="inline-flex flex-col gap-1 whitespace-nowrap tabular-nums">
    <span className="font-medium text-text-secondary dark:text-text-secondary">{time}</span>
    <span className="text-xs text-text-muted dark:text-text-muted">{day}</span>
  </time>;
}
