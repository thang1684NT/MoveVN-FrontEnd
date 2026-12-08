import { apiClient, bareApiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import type { PagedResult } from "@/features/admin/types";

export type AccountReviewDirection = "received" | "written";
export type AccountReviewRole = "owner" | "customer";
export type AccountReviewResponse = ReviewResponse & {
  revieweeName: string;
  revieweeAvatar: string | null;
  bookingCode: string;
  bookingRole: "Owner" | "Customer";
  vehicleName: string | null;
};

export type AccountReviewPage = PagedResult<AccountReviewResponse> & {
  totalReviews: number;
  averageRating: number | null;
  ratingCounts: Record<string, number>;
};

export async function getMyReviews(direction: AccountReviewDirection, role: AccountReviewRole, page: number, rating?: number, signal?: AbortSignal) {
  const res = await apiClient.get<ApiResponse<AccountReviewPage>>(endpoints.reviews.my, {
    params: { direction, role, page, pageSize: 5, rating }, signal,
  });
  if (!res.data.data) throw new Error("Missing account reviews");
  return res.data.data;
}

export type ReviewResponse = {
  id: number;
  bookingId: number;
  reviewerId: number;
  reviewerName: string;
  reviewerAvatar: string | null;
  revieweeId: number;
  vehicleId: number | null;
  rating: number;
  cleanlinessScore: number | null;
  accuracyScore: number | null;
  supportScore: number | null;
  comment: string | null;
  reviewType: string;
  createdAt: string;
  reply?: ReviewReply | null;
};

export type ReviewReply = {
  id: number;
  reviewId: number;
  replierId: number;
  replierName: string;
  replierAvatar: string | null;
  comment: string;
  createdAt: string;
  updatedAt: string;
  version: number;
};

export type CreateReviewRequest = {
  bookingId: number;
  rating: number;
  cleanlinessScore?: number;
  accuracyScore?: number;
  supportScore?: number;
  comment?: string;
};

export async function createCustomerReview(data: CreateReviewRequest): Promise<ReviewResponse> {
  const res = await apiClient.post<ApiResponse<ReviewResponse>>(endpoints.reviews.customer, data);
  return res.data.data!;
}

export async function createOwnerReview(data: CreateReviewRequest): Promise<ReviewResponse> {
  const res = await apiClient.post<ApiResponse<ReviewResponse>>(endpoints.reviews.owner, data);
  return res.data.data!;
}

export async function getBookingReviews(bookingId: number): Promise<ReviewResponse[]> {
  const res = await apiClient.get<ApiResponse<ReviewResponse[]>>(endpoints.reviews.byBooking(bookingId));
  return res.data.data ?? [];
}

export async function getVehicleReviews(vehicleId: number): Promise<ReviewResponse[]> {
  const res = await bareApiClient.get<ApiResponse<ReviewResponse[]>>(endpoints.reviews.byVehicle(vehicleId));
  return res.data.data ?? [];
}

export async function hasReviewed(bookingId: number): Promise<boolean> {
  const res = await apiClient.get<ApiResponse<boolean>>(endpoints.reviews.hasReviewed(bookingId));
  return res.data.data ?? false;
}

export async function replyReview(reviewId: number, comment: string, version?: number): Promise<ReviewResponse> {
  const res = await apiClient.put<ApiResponse<ReviewResponse>>(endpoints.reviews.reply(reviewId), { comment, version });
  return res.data.data!;
}
