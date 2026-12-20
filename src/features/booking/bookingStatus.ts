import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { BookingResponse, InspectionReportResponse } from "./types";

// Values are keys in the "booking" namespace, not display text.
export const BOOKING_STATUS_LABELS: Record<string, string> = {
  Pending: "status.pending",
  Approved: "status.approved",
  Rejected: "status.rejected",
  Cancelled: "status.cancelled",
  DepositPaid: "status.depositPaid",
  Confirmed: "status.confirmed",
  InProgress: "status.inProgress",
  Returning: "status.returning",
  Returned: "status.returned",
  Completed: "status.completed",
};

export function bookingStatusLabel(status: string): string {
  const key = BOOKING_STATUS_LABELS[status];
  return key ? i18n.t(key, { ns: "booking", defaultValue: status }) : status;
}

export function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getDate().toString().padStart(2, "0")}/${(d.getMonth() + 1).toString().padStart(2, "0")}/${d.getFullYear()}`;
}

export function formatDateTime(dateStr: string) {
  const d = new Date(dateStr);
  return `${formatDate(dateStr)} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}

export function formatCurrency(n: number) {
  return new Intl.NumberFormat(getFormatLocale()).format(n) + "đ";
}

export function getInspectionReport(reports: InspectionReportResponse[], type: "CheckIn" | "CheckOut") {
  return reports.find((report) => report.type === type);
}

export interface EscrowHoldInfo {
  hasCheckOutReport: boolean;
  holdUntilMs: number;
  withinHoldWindow: boolean;
  remainingHours: number;
}

export const ESCROW_HOLD_HOURS = 48;

export function escrowHoldInfo(
  checkOutReport: InspectionReportResponse | undefined,
  completedAt?: string | null,
  now = Date.now(),
): EscrowHoldInfo {
  const base = completedAt ? new Date(completedAt).getTime() : checkOutReport ? new Date(checkOutReport.createdAt).getTime() : 0;
  const withinHoldWindow = base > 0 && now < base + ESCROW_HOLD_HOURS * 60 * 60 * 1000;
  const remainingHours = base > 0 ? Math.max(Math.ceil((base + ESCROW_HOLD_HOURS * 60 * 60 * 1000 - now) / (60 * 60 * 1000)), 0) : 0;
  return {
    hasCheckOutReport: Boolean(checkOutReport),
    holdUntilMs: base > 0 ? base + ESCROW_HOLD_HOURS * 60 * 60 * 1000 : 0,
    withinHoldWindow,
    remainingHours,
  };
}

/**
 * Statuses a booking can only reach after the deposit has been paid.
 * Used to label the payment schedule (deposit paid vs. awaiting deposit).
 */
export const DEPOSIT_PAID_STATUSES = ["DepositPaid", "Confirmed", "InProgress", "Returning", "Returned", "Completed"] as const;

export function hasPaidDeposit(status: string): boolean {
  return (DEPOSIT_PAID_STATUSES as readonly string[]).includes(status);
}

export function canOwnerSettle(status: string, escrowStatus: string): boolean {
  return escrowStatus === "Held" && status === "Completed";
}

export function canCreateCheckIn(status: string, hasReport: boolean): boolean {
  return status === "DepositPaid" && !hasReport;
}

export function canCreateCheckOut(status: string, hasReport: boolean): boolean {
  return (status === "InProgress" || status === "Returning") && !hasReport;
}

export function canOwnerCancelBooking(status: string, startDate: string, now = Date.now()): boolean {
  return (status === "Approved" || status === "DepositPaid") && new Date(startDate).getTime() > now;
}

export function isPickupReached(startDate: string, now = Date.now()): boolean {
  return new Date(startDate).getTime() <= now;
}
// Once InProgress, confirmed pickup time is the actual trip start; otherwise fallback to scheduled start.
export function checkoutStartDate(booking: Pick<BookingResponse, "startDate" | "pickupConfirmedAt" | "statusHistory">): string {
  const timestamp = (value: string) => new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`).getTime();
  const inProgress = [
    ...(booking.pickupConfirmedAt ? [booking.pickupConfirmedAt] : []),
    ...(booking.statusHistory ?? []).filter(h => h.toStatus === "InProgress").map(h => h.createdAt),
  ];
  const anchor = inProgress.length > 0
    ? inProgress.reduce((first, value) => timestamp(value) < timestamp(first) ? value : first)
    : booking.startDate;
  return new Date(Math.floor(timestamp(anchor) / 60000) * 60000).toISOString();
}

export function getLatestInspectionReport(
  reports: InspectionReportResponse[],
  type: "CheckIn" | "CheckOut",
): InspectionReportResponse | undefined {
  return reports
    .filter((report) => report.type === type)
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1) || +new Date(b.createdAt) - +new Date(a.createdAt))[0];
}

export function getActualPickupTime(
  booking: Pick<BookingResponse, "pickupConfirmedAt">,
  reports: InspectionReportResponse[] = [],
): string | null {
  return booking.pickupConfirmedAt ?? getLatestInspectionReport(reports, "CheckIn")?.createdAt ?? null;
}

export function getActualReturnTime(
  booking: Pick<BookingResponse, "actualReturnAt" | "returnedAt">,
  reports: InspectionReportResponse[] = [],
): string | null {
  const checkOut = getLatestInspectionReport(reports, "CheckOut");
  return checkOut?.actualReturnAt ?? booking.actualReturnAt ?? checkOut?.createdAt ?? booking.returnedAt ?? null;
}
