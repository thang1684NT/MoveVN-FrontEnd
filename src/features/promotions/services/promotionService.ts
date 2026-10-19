import { apiClient } from "@/services/apiClient";
import type { ApiResponse } from "@/features/auth/types";
import type { Promotion, ApplyPromotionResponse, BookingSponsorStatement, SponsorAttributionSummary, SponsorBudgetSnapshot, FeeReceivable } from "../types";

const BASE = "/api/promotions";

export async function getPromotions(params: { keyword?: string; isActive?: boolean; page?: number; pageSize?: number }) {
  const res = await apiClient.get<any>(BASE, { params });
  return res.data.data as { items: Promotion[]; total: number; page: number; pageSize: number };
}

export async function getPromotion(id: number) {
  const res = await apiClient.get<any>(`${BASE}/${id}`);
  return res.data.data as Promotion;
}

export async function createPromotion(payload: {
  code: string; name: string; description?: string;
  discountType: string; discountValue: number;
  maxDiscountAmount?: number; minOrderAmount?: number;
  vehicleType: string; whoBears: string;
  ownerBearsPercent?: number; ownerId?: number;
  startAt: string; endAt?: string; maxUsageCount: number;
}) {
  const res = await apiClient.post<any>(BASE, payload);
  return res.data.data as Promotion;
}

export async function updatePromotion(id: number, payload: Partial<{
  name: string; description: string; discountValue: number;
  maxDiscountAmount: number; minOrderAmount: number;
  vehicleType: string; whoBears: string;
  ownerBearsPercent: number; startAt: string; endAt: string;
  maxUsageCount: number; isActive: boolean;
}>) {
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

export async function validatePromotion(code: string, vehicleId: number, totalAmount: number) {
  const res = await apiClient.post<any>(`${BASE}/validate`, { code, vehicleId, totalAmount });
  return res.data.data as ApplyPromotionResponse;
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
  return res.data.data as Promotion[];
}

export async function getActivePromotions() {
  const res = await apiClient.get<any>(`${BASE}/active`);
  return res.data.data as Promotion[];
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
