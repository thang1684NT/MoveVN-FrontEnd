import { getFormatLocale } from "@/i18n/formatLocale";

export const dashboardButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-ui-border bg-surface-card px-3.5 text-sm font-semibold text-text-primary transition-colors hover:border-brand-400 hover:text-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-60";

export function formatCount(value: number) { return value.toLocaleString(getFormatLocale()); }

export function formatWorkTime(value: string | number, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(getFormatLocale(), { ...options, timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
}
