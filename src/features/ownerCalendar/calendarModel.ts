import i18n from "@/i18n";

const NS = "owner";
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: NS, defaultValue });

export type CalendarState = "Available" | "Rented" | "Reserved" | "Pending" | "Preparing" | "Blocked" | "Unavailable" | "Overdue";
export type CalendarEvent = { id: string; kind: "Pending" | "Booking" | "Finished" | "Preparation" | "Blocked" | "Overdue"; startAt: string; endAt: string; bookingId: number | null; bookingCode: string | null; bookingStatus: string | null; label: string; estimatedReturn: boolean };
export type CalendarVehicle = { vehicleId: number; name: string; licensePlate: string; vehicleType: string; listingStatus: string; nowState: CalendarState; activeBookingId: number | null; activeBookingCode: string | null; events: CalendarEvent[] };
export type CalendarFilters = { fromDate: string; toDate: string; keyword: string; vehicleType: string; state: string; page: number; pageSize: number };
export type FleetCalendar = { fromDate: string; toDate: string; generatedAt: string; timeZone: string; turnaroundMinutes: number; summary: { vehicles: number; available: number; rented: number; blocked: number; overdue: number; pickupsNext24Hours: number; returnsNext24Hours: number }; vehicles: { items: CalendarVehicle[]; page: number; pageSize: number; totalCount: number; totalPages: number } };

const lazyLabels = <K extends string>(entries: [K, string, string][]): Record<K, string> => {
  const record = {} as Record<K, string>;
  for (const [code, key, defaultValue] of entries)
    Object.defineProperty(record, code, { get: () => t(key, defaultValue), enumerable: true });
  return record;
};

export const stateLabels: Record<CalendarState, string> = lazyLabels([
  ["Available", "calendar.states.Available", "Đang trống"],
  ["Rented", "calendar.states.Rented", "Đã bàn giao"],
  ["Reserved", "calendar.states.Reserved", "Đến giờ giao"],
  ["Pending", "calendar.states.Pending", "Chờ duyệt"],
  ["Preparing", "calendar.states.Preparing", "Đang chuẩn bị"],
  ["Blocked", "calendar.states.Blocked", "Đã chặn"],
  ["Unavailable", "calendar.states.Unavailable", "Chưa mở cho thuê"],
  ["Overdue", "calendar.states.Overdue", "Quá giờ trả"],
]);
export const eventLabels: Record<CalendarEvent["kind"], string> = lazyLabels([
  ["Pending", "calendar.events.Pending", "Chờ duyệt"],
  ["Booking", "calendar.events.Booking", "Lịch thuê"],
  ["Finished", "calendar.events.Finished", "Đã kết thúc chuyến"],
  ["Preparation", "calendar.events.Preparation", "Chuẩn bị xe"],
  ["Blocked", "calendar.events.Blocked", "Ngày chặn"],
  ["Overdue", "calendar.events.Overdue", "Quá giờ trả"],
]);
export const eventColors: Record<CalendarEvent["kind"], string> = {
  Pending: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  Booking: "border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-200",
  Finished: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
  Preparation: "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200",
  Blocked: "border-orange-200 bg-orange-50 text-orange-900 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200",
  Overdue: "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200",
};
const DAY = 86400000;
export const vietnamToday = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
export const dateShift = (date: string, days: number) => new Date(Date.parse(date + "T00:00:00Z") + days * DAY).toISOString().slice(0, 10);
export const shortDate = (date: string) => date.slice(8, 10) + "/" + date.slice(5, 7);
export function periodFor(mode: "week" | "month", date: string) {
  const d = new Date(date + "T00:00:00Z");
  if (mode === "week") { const start = dateShift(date, -((d.getUTCDay() + 6) % 7)); return { fromDate: start, toDate: dateShift(start, 6) }; }
  d.setUTCDate(1); const start = d.toISOString().slice(0, 10); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
  return { fromDate: start, toDate: d.toISOString().slice(0, 10) };
}
export function validDates(from: string, to: string) {
  const valid = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
  return valid(from) && valid(to) && from >= "2000-01-01" && to <= "2100-12-31" && from <= to && Date.parse(to) - Date.parse(from) < 62 * DAY;
}
export function calendarDays(from: string, to: string) {
  if (!validDates(from, to)) return [];
  return Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1 }, (_, i) => dateShift(from, i));
}
// Server timestamps represent UTC instants; a legacy timestamp without Z is also UTC.
export const instant = (value: string) => Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : value + "Z");
export const dateTime = (value: string) => new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(instant(value));
export function eventsOnDay(events: CalendarEvent[], day: string) {
  const start = Date.parse(day + "T00:00:00+07:00");
  return events.filter(event => instant(event.startAt) < start + DAY && instant(event.endAt) > start);
}
