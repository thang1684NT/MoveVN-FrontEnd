import type { BookingResponse, InspectionReportResponse } from "./types";

export const BOOKING_STATUS_LABELS: Record<string, string> = {
  Pending: "Chờ duyệt",
  Approved: "Đã duyệt",
  Rejected: "Đã từ chối",
  Cancelled: "Đã hủy",
  DepositPaid: "Đã đặt cọc",
  Confirmed: "Đã xác nhận",
  InProgress: "Đang nhận xe",
  Completed: "Hoàn thành",
};

export function bookingStatusLabel(status: string): string {
  return BOOKING_STATUS_LABELS[status] ?? status;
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
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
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

export function escrowHoldInfo(checkOutReport: InspectionReportResponse | undefined, now = Date.now()): EscrowHoldInfo {
  if (!checkOutReport) {
    return { hasCheckOutReport: false, holdUntilMs: 0, withinHoldWindow: false, remainingHours: 0 };
  }
  const holdUntilMs = new Date(checkOutReport.createdAt).getTime() + ESCROW_HOLD_HOURS * 60 * 60 * 1000;
  const withinHoldWindow = now < holdUntilMs;
  return {
    hasCheckOutReport: true,
    holdUntilMs,
    withinHoldWindow,
    remainingHours: Math.max(Math.ceil((holdUntilMs - now) / (60 * 60 * 1000)), 0),
  };
}

export function canOwnerSettle(status: string, escrowStatus: string): boolean {
  return escrowStatus === "Held" && (status === "InProgress" || status === "Completed");
}

export function canCreateCheckIn(status: string, hasReport: boolean): boolean {
  return (status === "DepositPaid" || status === "Confirmed") && !hasReport;
}

export function canCreateCheckOut(status: string, hasReport: boolean): boolean {
  return status === "InProgress" && !hasReport;
}

export function canOwnerCancelBooking(status: string, startDate: string, now = Date.now()): boolean {
  return (status === "Approved" || status === "DepositPaid") && new Date(startDate).getTime() > now;
}

export function isPickupReached(startDate: string, now = Date.now()): boolean {
  return new Date(startDate).getTime() <= now;
}

export function isCheckInAvailable(booking: Pick<BookingResponse, "canCheckInNow" | "startDate">): boolean {
  return booking.canCheckInNow ?? isPickupReached(booking.startDate);
}
