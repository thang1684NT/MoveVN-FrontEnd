import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { TOptions } from "i18next";

const NS = "profile";

const t = (key: string, options?: TOptions) => i18n.t(key, { ns: NS, ...options });

export function relativeTime(value: string): string {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";

  const diff = Date.now() - time;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return t("justNow");
  if (mins < 60) return t("minutesAgo", { count: mins });

  const hours = Math.floor(mins / 60);
  if (hours < 24) return t("hoursAgo", { count: hours });

  const days = Math.floor(hours / 24);
  if (days < 7) return t("daysAgo", { count: days });

  const weeks = Math.floor(days / 7);
  if (weeks < 4) return t("weeksAgo", { count: weeks });

  return new Date(value).toLocaleDateString(getFormatLocale());
}

export function memberYear(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.getFullYear().toString();
}
