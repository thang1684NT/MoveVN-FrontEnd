import i18n from "@/i18n";
import type { BusyPeriod } from "./types";

const NS = "common";
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: NS, defaultValue });

export const TURNAROUND_MESSAGE = t("rentalPicker.turnaroundShort", "Xe cần 60 phút để kiểm tra, vệ sinh giữa hai chuyến. Vui lòng chọn giờ cách booking khác ít nhất 1 tiếng.");
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export function isPickupTooSoon(value: string, now = Date.now()): boolean {
  return rentalTimestamp(value) < now + HOUR;
}

export function firstPickupSlot(now: number): number {
  return Math.ceil((now + HOUR) / HOUR) * HOUR;
}

export type RentalAvailabilityMessages = {
  endBeforeStart: string;
  pickupInFuture: string;
  turnaround: string;
};

// Đánh giá tại thời điểm gọi để nhãn cập nhật khi đổi ngôn ngữ.
function defaultMessages(): RentalAvailabilityMessages {
  return {
    endBeforeStart: t("rentalPicker.endBeforeStart", "Thời gian trả xe phải sau thời gian nhận xe."),
    pickupInFuture: t("rentalPicker.pickupInFuture", "Vui lòng chọn giờ nhận cách hiện tại ít nhất 60 phút để chủ xe chuẩn bị xe."),
    turnaround: t("rentalPicker.turnaroundShort", TURNAROUND_MESSAGE),
  };
}

// datetime-local in the booking API represents Vietnam wall time; ISO timestamps
// returned by the server carry their own offset.
export function rentalTimestamp(value: string): number {
  return Date.parse(/(?:Z|[+-]\d\d:\d\d)$/i.test(value) ? value : `${value.length === 10 ? value + "T00:00:00" : value}+07:00`);
}

export function unavailableIntervals(periods: BusyPeriod[]): Array<[number, number]> {
  return periods.map(p => {
    if (p.unavailableFrom && p.unavailableUntil)
      return [rentalTimestamp(p.unavailableFrom), rentalTimestamp(p.unavailableUntil)] as [number, number];
    if (p.startAt && p.endAt)
      return [rentalTimestamp(p.startAt) - HOUR, rentalTimestamp(p.endAt) + HOUR] as [number, number];
    // Old APIs only expose whole days. Keep a conservative fallback.
    return [rentalTimestamp(p.startDate.slice(0, 10)), rentalTimestamp(p.endDate.slice(0, 10)) + DAY] as [number, number];
  }).filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s);
}

export function isPickupUnavailable(value: string, periods: BusyPeriod[]): boolean {
  if (isPickupTooSoon(value)) return true;
  const time = rentalTimestamp(value);
  return unavailableIntervals(periods).some(([s, e]) => time >= s && time < e);
}

export function rentalAvailabilityError(
  start: string,
  end: string,
  periods: BusyPeriod[],
  messages?: RentalAvailabilityMessages,
): string {
  if (!start || !end) return "";
  const m = messages ?? defaultMessages();
  const from = rentalTimestamp(start), until = rentalTimestamp(end);
  if (!Number.isFinite(from) || !Number.isFinite(until) || until <= from)
    return m.endBeforeStart;
  if (isPickupTooSoon(start))
    return m.pickupInFuture;
  return unavailableIntervals(periods).some(([s, e]) => from < e && until > s) ? m.turnaround : "";
}

export function isWholeDayUnavailable(date: string, periods: BusyPeriod[]): boolean {
  const start = rentalTimestamp(date.slice(0, 10)), end = start + DAY;
  let cursor = start;
  for (const [from, until] of unavailableIntervals(periods).sort((a, b) => a[0] - b[0])) {
    if (until <= cursor) continue;
    if (from > cursor) return false;
    cursor = Math.max(cursor, until);
    if (cursor >= end) return true;
  }
  return false;
}
