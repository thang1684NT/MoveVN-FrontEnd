import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { OwnerFinancialAlerts } from "./types";
import type { ApiResponse } from "@/features/auth/types";
import type { BookingResponse, BookingCancellationQuote, BookingListRequest, BookingOperationsSummary, CreateBookingRequest, InspectionReportResponse, RejectBookingRequest } from "./types";

export async function createBooking(data: CreateBookingRequest): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(endpoints.bookings.base, data);
  return res.data.data!;
}

export async function getBookingById(id: number): Promise<BookingResponse> {
  const res = await apiClient.get<ApiResponse<BookingResponse>>(endpoints.bookings.byId(id));
  return res.data.data!;
}

export async function getOwnerFinancialAlerts(): Promise<OwnerFinancialAlerts> {
  const res = await apiClient.get<ApiResponse<OwnerFinancialAlerts>>(`${endpoints.bookings.base}/owner/financial-alerts`);
  return res.data.data!;
}

export async function getMyBookings(params: BookingListRequest): Promise<{ items: BookingResponse[]; totalCount: number; page: number; pageSize: number }> {
  const res = await apiClient.get<ApiResponse<{ items: BookingResponse[]; totalCount: number; page: number; pageSize: number }>>(endpoints.bookings.my, { params });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 10 };
}

export async function getOwnerBookings(params: BookingListRequest): Promise<{ items: BookingResponse[]; totalCount: number; page: number; pageSize: number }> {
  const res = await apiClient.get<ApiResponse<{ items: BookingResponse[]; totalCount: number; page: number; pageSize: number }>>(endpoints.bookings.owner, { params });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 10 };
}

export async function getAllBookings(params: BookingListRequest): Promise<{ items: BookingResponse[]; totalCount: number; page: number; pageSize: number }> {
  const res = await apiClient.get<ApiResponse<{ items: BookingResponse[]; totalCount: number; page: number; pageSize: number }>>(endpoints.bookings.all, { params });
  return res.data.data ?? { items: [], totalCount: 0, page: 1, pageSize: 10 };
}

export async function getBookingOperationsSummary(): Promise<BookingOperationsSummary> {
  const res = await apiClient.get<ApiResponse<BookingOperationsSummary>>(endpoints.bookings.operationsSummary);
  if (!res.data.data) throw new Error("Missing booking operations summary");
  return res.data.data;
}

export async function approveBooking(id: number): Promise<BookingResponse> {
  const res = await apiClient.put<ApiResponse<BookingResponse>>(endpoints.bookings.approve(id));
  return res.data.data!;
}

export async function rejectBooking(id: number, data: RejectBookingRequest): Promise<BookingResponse> {
  const res = await apiClient.put<ApiResponse<BookingResponse>>(endpoints.bookings.reject(id), data);
  return res.data.data!;
}

export async function ownerCompleteBooking(id: number): Promise<BookingResponse> {
  const res = await apiClient.put<ApiResponse<BookingResponse>>(endpoints.bookings.ownerComplete(id));
  return res.data.data!;
}

export async function staffConfirmCheckIn(id: number, reason: string): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(endpoints.bookings.staffConfirmCheckIn(id), { reason });
  return res.data.data!;
}

export async function createCheckInReport(id: number, data: FormData): Promise<InspectionReportResponse> {
  const res = await apiClient.post<ApiResponse<InspectionReportResponse>>(endpoints.bookings.checkIn(id), data, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data.data!;
}

export async function createCheckOutReport(id: number, data: FormData): Promise<InspectionReportResponse> {
  const res = await apiClient.post<ApiResponse<InspectionReportResponse>>(endpoints.bookings.checkOut(id), data, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data.data!;
}

export async function confirmCheckIn(id: number, expectedVersion = 1): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/check-in/confirm-version`, { expectedVersion });
  return res.data.data!;
}

export async function confirmCheckOut(id: number, expectedVersion = 1, paymentMethod?: import("./types").CheckoutPaymentMethod): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(endpoints.bookings.confirmCheckOut(id), { expectedVersion, ...(paymentMethod ? { paymentMethod } : {}) });
  return res.data.data!;
}

export async function amendCheckout(id: number, request: {
  additionalSurcharges?: import("./types").CheckoutSurchargeSelection[];
  applyCurrentLateReturnPolicy?: boolean;
  expectedVersion: number; reason: string; actualReturnAt: string;
  odometerKm?: number; fuelLevel?: string; damageNoted: boolean; damageDescription?: string;
}): Promise<InspectionReportResponse> {
  const res = await apiClient.patch<ApiResponse<InspectionReportResponse>>(`/api/bookings/${id}/check-out`, request);
  return res.data.data!;
}

export async function reportReturn(id: number): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(endpoints.bookings.reportReturn(id));
  return res.data.data!;
}

export async function reportOwnerNoShow(id: number): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/no-show/report`);
  return res.data.data!;
}

export async function confirmReceipt(
  id: number,
  body?: { hasDamages?: boolean; damageNote?: string },
): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(endpoints.bookings.confirmReceipt(id), body);
  return res.data.data!;
}

export async function getInspectionReports(id: number): Promise<InspectionReportResponse[]> {
  const res = await apiClient.get<ApiResponse<InspectionReportResponse[]>>(endpoints.bookings.inspectionReports(id));
  return res.data.data ?? [];
}

export async function getBookingCancellationQuote(id: number): Promise<BookingCancellationQuote> {
  const res = await apiClient.get<ApiResponse<BookingCancellationQuote>>(endpoints.bookings.cancellationQuote(id));
  return res.data.data!;
}

export async function cancelBooking(id: number, reason?: string, quote?: BookingCancellationQuote): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(endpoints.bookings.cancel(id), {
    reason, expectedRefundAmount: quote?.refundAmount, expectedForfeitedAmount: quote?.forfeitedAmount,
  });
  return res.data.data!;
}

export async function acceptLatePickup(id: number): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/accept-late-pickup`);
  return res.data.data!;
}

export async function staffConfirmCheckOut(id: number, expectedVersion: number, reason: string): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/staff-confirm-checkout`, { expectedVersion, reason });
  return res.data.data!;
}

export async function resolveRestrictedBooking(id: number, reason: string, customerFault: boolean): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/resolve-restriction`, { reason, customerFault });
  return res.data.data!;
}

export async function cancelBookingByOwner(id: number, reason?: string): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/owner-cancel`, { reason });
  return res.data.data!;
}

export async function settleCheckoutSurcharges(id: number, request: { action: "Wallet" | "External" | "ConfirmExternal"; expectedVersion: number; note?: string }): Promise<BookingResponse> {
  const res = await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/surcharges/payment`, request);
  return res.data.data!;
}

export async function requestCheckInRevision(id: number, expectedVersion: number, reason: string): Promise<InspectionReportResponse> {
  const res = await apiClient.post<ApiResponse<InspectionReportResponse>>(`/api/bookings/${id}/check-in/revision-request`, { expectedVersion, reason });
  return res.data.data!;
}

export async function requestCheckOutRevision(id: number, expectedVersion: number, reason: string): Promise<InspectionReportResponse> {
  const res = await apiClient.post<ApiResponse<InspectionReportResponse>>(`/api/bookings/${id}/check-out/revision-request`, { expectedVersion, reason });
  return res.data.data!;
}

export async function requestSettlement(id: number): Promise<BookingResponse> {
  return (await apiClient.post<ApiResponse<BookingResponse>>(`/api/bookings/${id}/settlement`)).data.data!;
}
