import { apiClient } from "@/services/apiClient";
import { endpoints } from "@/services/endpoints";
import type { ApiResponse } from "@/features/auth/types";
import axios from "axios";
import type { ReviewReply } from "@/features/review/reviewService";

export type PublicProfileVehicle = {
  id: number;
  brandName: string;
  modelName: string;
  variantName: string | null;
  vehicleType: string;
  year: number;
  pricePerDay: number;
  primaryImage: string | null;
  address: string;
};

export type PublicProfileReview = {
  id: number;
  reviewerId: number;
  reviewerName: string;
  reviewerAvatar: string | null;
  rating: number;
  comment: string | null;
  createdAt: string;
  revieweeRole: "Owner" | "Customer";
  vehicleId: number | null;
  vehicleName: string | null;
  reply?: ReviewReply | null;
};

export type PublicProfileReviewRole = "owner" | "customer";
export type PublicProfileReviewSort = "recent" | "highest" | "lowest";

export type PublicProfileReviewsPage = {
  reviews: PublicProfileReview[];
  total: number;
  page: number;
  pageSize: number;
  ratingCounts: Record<string, number>;
};

export type PublicUserProfile = {
  userId: number;
  fullName: string;
  avatarUrl: string | null;
  isOnline: boolean;
  createdAt: string;
  lastSeenAt: string | null;

  isOwner: boolean;
  isVerified: boolean;
  averageRating: number | null;
  ownerReviewCount: number;
  ownerAverageRating: number | null;
  customerReviewCount: number;
  customerAverageRating: number | null;

  completedTripsAsOwner: number;
  completedTripsAsCustomer: number;
  totalReviewsReceived: number;
  totalVehicles: number;

  vehicles: PublicProfileVehicle[];
  reviews: PublicProfileReview[];
};

export async function getPublicUserProfile(userId: number): Promise<PublicUserProfile> {
  const res = await apiClient.get<ApiResponse<PublicUserProfile>>(endpoints.users.profile(userId));
  return res.data.data;
}

export async function getPublicProfileReviews(
  userId: number,
  role: PublicProfileReviewRole,
  page: number,
  rating: number | null,
  sort: PublicProfileReviewSort,
): Promise<PublicProfileReviewsPage> {
  const res = await apiClient.get<ApiResponse<PublicProfileReviewsPage>>(endpoints.users.profileReviews(userId), {
    params: { role, page, pageSize: 5, rating: rating ?? undefined, sort },
  });
  return res.data.data;
}

export function isPublicProfileNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}
