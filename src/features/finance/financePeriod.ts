export type FinancePeriod = "day" | "week" | "month" | "quarter" | "year" | "custom";
export const financePeriodKeys: Record<FinancePeriod, string> = {
  day: "period.day", week: "period.week", month: "period.month", quarter: "period.quarter", year: "period.year", custom: "period.custom",
};

export function vietnamToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) => parts.find(p => p.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

export function financePeriodRange(period: Exclude<FinancePeriod, "custom">, anchor: string) {
  const start = new Date(`${anchor}T12:00:00Z`);
  if (Number.isNaN(start.getTime())) return { from: "", to: "" };
  if (period === "week") start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  if (period === "month") start.setUTCDate(1);
  if (period === "quarter") start.setUTCMonth(Math.floor(start.getUTCMonth() / 3) * 3, 1);
  if (period === "year") start.setUTCMonth(0, 1);
  const end = new Date(start);
  if (period === "week") end.setUTCDate(end.getUTCDate() + 6);
  if (period === "month") end.setUTCMonth(end.getUTCMonth() + 1, 0);
  if (period === "quarter") end.setUTCMonth(end.getUTCMonth() + 3, 0);
  if (period === "year") end.setUTCFullYear(end.getUTCFullYear() + 1, 0, 0);
  return { from: isoDate(start), to: isoDate(end) };
}

export function shiftFinancePeriod(period: Exclude<FinancePeriod, "custom">, anchor: string, direction: number) {
  const range = financePeriodRange(period, anchor);
  if (!range.from) return anchor;
  const date = new Date(`${range.from}T12:00:00Z`);
  if (period === "day" || period === "week") date.setUTCDate(date.getUTCDate() + direction * (period === "week" ? 7 : 1));
  else date.setUTCMonth(date.getUTCMonth() + direction * (period === "year" ? 12 : period === "quarter" ? 3 : 1));
  return isoDate(date);
}
