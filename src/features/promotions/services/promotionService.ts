import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { Promotion, ApplyPromotionResponse, BookingSponsorStatement, SponsorAttributionSummary, SponsorBudgetSnapshot, FeeReceivable, PromotionOwnerOption, PromotionParticipation } from "../types";
import type { CreatePromotionPayload, UpdatePromotionPayload } from "../promotionPayload";

const BASE = "/api/promotions";

export async function getPromotions(params: { keyword?: string; isActive?: boolean; page?: number; pageSize?: number }) {
  const res = await apiClient.get<any>(BASE, { params });
  return res.data.data as { items: Promotion[]; total: number; page: number; pageSize: number };
}

export async function getPromotion(id: number) {
  const res = await apiClient.get<any>(`${BASE}/${id}`);
  return res.data.data as Promotion;
}

export async function createPromotion(payload: CreatePromotionPayload) {
  const res = await apiClient.post<any>(BASE, payload);
  return res.data.data as Promotion;
}

export async function updatePromotion(id: number, payload: Partial<UpdatePromotionPayload>) {
  const res = await apiClient.put<any>(`${BASE}/${id}`, payload);
  return res.data.data as Promotion;
}

export async function deletePromotion(id: number) {
  await apiClient.delete(`${BASE}/${id}`);
}

export async function togglePromotion(id: number) {
  const res = await apiClient.patch<any>(`${BASE}/${id}/toggle`);
  return res.data.data as { isActive: boolean };
}

/**
 * Preview a voucher against server pricing. The backend deliberately ignores any
 * client-supplied amount, so the caller MUST provide vehicle + rental window; the
 * returned discount is what checkout will actually charge.
 */
export async function validatePromotion(
  code: string,
  vehicleId: number,
  startDate: string,
  endDate: string,
): Promise<ApplyPromotionResponse> {
  const res = await apiClient.post<ApiResponse<ApplyPromotionResponse>>(`${BASE}/validate`, {
    code,
    vehicleId,
    startDate,
    endDate,
  });
  const envelope = res.data;
  if (envelope.status && envelope.data) {
    return envelope.data;
  }
  // Backend rejects with HTTP 200 + status:false and data:null; the real reason
  // lives in envelope.message. Return it as a failed result so callers show that
  // reason instead of crashing on null or falling back to a generic message.
  return {
    success: false,
    message: envelope.message || undefined,
    promotionId: 0,
    code,
    discountAmount: 0,
    systemPaidAmount: 0,
    ownerPaidAmount: 0,
    finalAmount: 0,
    rentalAmount: 0,
    pricedByServer: false,
  };
}

export async function approvePromotion(id: number) {
  const res = await apiClient.post<any>(`${BASE}/${id}/approve`);
  return res.data.data as Promotion;
}

export async function rejectPromotion(id: number) {
  const res = await apiClient.post<any>(`${BASE}/${id}/reject`);
  return res.data.data as Promotion;
}

export async function getPendingPromotions() {
  const res = await apiClient.get<any>(`${BASE}/pending`);
  return res.data.data as Promotion[];
}

export async function getMyPromotions() {
  const res = await apiClient.get<any>(`${BASE}/my`);
  return res.data.data as Promotion[];
}

export async function adminApprovePromotion(id: number) {
  const res = await apiClient.post<any>(`${BASE}/${id}/admin-approve`);
  return res.data.data as Promotion;
}

export async function adminRejectPromotion(id: number) {
  const res = await apiClient.post<any>(`${BASE}/${id}/admin-reject`);
  return res.data.data as Promotion;
}

export async function getActivePromotions(vehicleId?: number) {
  const res = await apiClient.get<any>(`${BASE}/active`, {
    params: vehicleId ? { vehicleId } : undefined,
  });
  return res.data.data as Promotion[];
}

/** Owner picker for the Admin promotion form (never a raw numeric owner id). */
export async function getPromotionOwnerOptions() {
  const res = await apiClient.get<any>(`${BASE}/owners`);
  return res.data.data as PromotionOwnerOption[];
}

/** Admin-published global campaigns the current owner is invited to join. */
export async function getPromotionInvitations() {
  const res = await apiClient.get<any>(`${BASE}/invitations`);
  return res.data.data as Promotion[];
}

export async function getPromotionParticipation(promotionId: number) {
  const res = await apiClient.get<any>(`${BASE}/${promotionId}/participation`);
  return (res.data.data as PromotionParticipation | null) ?? null;
}

/**
 * The backend derives the owner from the token; callers can never opt in on
 * behalf of another owner.
 */
export async function setPromotionParticipation(promotionId: number, accept: boolean) {
  const res = await apiClient.post<any>(`${BASE}/${promotionId}/participation`, { accept });
  return res.data.data as Promotion;
}

export async function getSponsorStatement(bookingId: number) {
  const res = await apiClient.get<ApiResponse<BookingSponsorStatement>>(`${BASE}/bookings/${bookingId}/sponsor-statement`);
  return res.data.data as BookingSponsorStatement;
}

export async function getSponsorAttribution(promotionId: number) {
  const res = await apiClient.get<ApiResponse<SponsorAttributionSummary>>(`${BASE}/${promotionId}/sponsor-attribution`);
  return res.data.data as SponsorAttributionSummary;
}

export async function getSponsorBudget() {
  const res = await apiClient.get<ApiResponse<SponsorBudgetSnapshot>>(`${BASE}/sponsor-budget`);
  return res.data.data as SponsorBudgetSnapshot;
}

export async function getFeeReceivable(bookingId: number) {
  const res = await apiClient.get<ApiResponse<FeeReceivable | null>>(`${BASE}/bookings/${bookingId}/fee-receivable`);
  return (res.data.data as FeeReceivable | null) ?? null;
}

export async function collectFeeReceivable(
  bookingId: number,
  payload: { amount: number; method?: string; referenceId?: number; idempotencyKey: string; note?: string },
) {
  const res = await apiClient.post(`${BASE}/bookings/${bookingId}/fee-receivable/collect`, payload);
  return res.data.data as { applied: boolean; reason: string | null; outstanding: number; status: string };
}

export async function waiveFeeReceivable(bookingId: number, payload: { amount?: number; reason: string }) {
  const res = await apiClient.post(`${BASE}/bookings/${bookingId}/fee-receivable/waive`, payload);
  return res.data.data as { applied: boolean; reason: string | null; outstanding: number; status: string };
}
