import type { BookingDateBasis, BookingListRequest, BookingResponse } from "./types";

export interface BookingOperationsFilters {
  keyword: string;
  status: string;
  vehicleType: string;
  depositStatus: string;
  dateBasis: BookingDateBasis;
  fromAt: string;
  toAt: string;
  stage: string;
  queue: string;
  sortBy: string;
}

export const emptyOperationsFilters: BookingOperationsFilters = {
  keyword: "", status: "", vehicleType: "", depositStatus: "", dateBasis: "RentalPeriod",
  fromAt: "", toAt: "", stage: "", queue: "", sortBy: "Newest",
};

// Native datetime-local is Vietnam wall time, regardless of the operator's OS timezone.
export function vietnamInputToUtc(value: string, endOfMinute = false): string | undefined {
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new RangeError("Invalid booking time");
  const date = new Date(`${value}${endOfMinute ? ":59.999" : ":00"}+07:00`);
  if (!Number.isFinite(date.getTime())) throw new RangeError("Invalid booking time");
  return date.toISOString();
}

export function operationsListRequest(filters: BookingOperationsFilters, page: number, pageSize = 10): BookingListRequest {
  return {
    page, pageSize, dateBasis: filters.dateBasis, sortBy: filters.sortBy,
    keyword: filters.keyword.trim() || undefined, status: filters.status || undefined,
    vehicleType: filters.vehicleType || undefined, depositStatus: filters.depositStatus || undefined,
    stage: filters.stage || undefined, queue: filters.queue || undefined,
    fromAt: vietnamInputToUtc(filters.fromAt),
    toAt: vietnamInputToUtc(filters.toAt, filters.fromAt !== filters.toAt),
  };
}

export function formatOperationsTime(value?: string | null, withYear = false): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", hourCycle: "h23", hour: "2-digit", minute: "2-digit",
    day: "2-digit", month: "2-digit", year: "numeric",
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]));
  return `${parts.hour}:${parts.minute} · ${parts.day}/${parts.month}${withYear ? `/${parts.year}` : ""}`;
}

export function isBookingOverdue(booking: BookingResponse, asOf: number): boolean {
  return ["InProgress", "Returning"].includes(booking.status) && Boolean(booking.pickupConfirmedAt)
    && !booking.actualReturnAt && Date.parse(booking.endDate) < asOf;
}

export function bookingPageCsv(items: BookingResponse[], headings: string[]): string {
  const cell = (value: unknown) => {
    const raw = String(value ?? "");
    const safe = /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = items.map(item => [item.bookingCode, item.vehicleName, item.vehicleLicensePlate ?? item.vehicleDetails?.licensePlate,
    item.customerName, item.ownerName, formatOperationsTime(item.startDate, true), formatOperationsTime(item.pickupConfirmedAt, true),
    formatOperationsTime(item.endDate, true), formatOperationsTime(item.actualReturnAt, true), item.totalAmount,
    item.depositAmount, item.verifiedRentalPaidAmount ?? "", item.status]);
  return "\uFEFF" + [headings, ...rows].map(row => row.map(cell).join(",")).join("\r\n");
}
