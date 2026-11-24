/** Rental wall-clock values always belong to Vietnam, regardless of device timezone. */
export const RENTAL_TIME_ZONE = "Asia/Ho_Chi_Minh";
export type RentalDateParts = { date: string; time: string };

export function rentalDateParts(iso?: string | null): RentalDateParts {
  if (!iso) return { date: "", time: "" };
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return { date: iso, time: "" };
  const value = new Date(iso);
  if (!Number.isFinite(value.getTime())) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: RENTAL_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(value);
  const part = (key: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === key)?.value ?? "";
  return { date: `${part("year")}-${part("month")}-${part("day")}`, time: `${part("hour")}:${part("minute")}` };
}

export function rentalInstant(parts: RentalDateParts): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(parts.date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(parts.time)) return null;
  const value = new Date(`${parts.date}T${parts.time}:00+07:00`);
  if (!Number.isFinite(value.getTime())) return null;
  const normalized = rentalDateParts(value.toISOString());
  return normalized.date === parts.date && normalized.time === parts.time ? value.toISOString() : null;
}

/** A new day clears an old clock; a same-day refinement preserves the user's saved time. */
export function mergeRentalPeriod(saved: { startAt?: string | null; endAt?: string | null }, latest: { startAt?: string | null; endAt?: string | null }) {
  const result = { ...saved };
  for (const key of ["startAt", "endAt"] as const) {
    const value = latest[key];
    if (!value) continue;
    if (value.length === 10 && rentalDateParts(saved[key]).date === value && rentalDateParts(saved[key]).time) continue;
    result[key] = value;
  }
  return result;
}

export function formatRentalDate(value: string, locale: "vi" | "en" = "vi", dateOnly = false): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+07:00` : value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "vi-VN", {
    timeZone: RENTAL_TIME_ZONE, dateStyle: "medium", ...(dateOnly ? {} : { timeStyle: "short" as const }),
  }).format(date);
}
