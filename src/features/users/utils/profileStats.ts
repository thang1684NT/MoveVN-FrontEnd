import i18n from "@/i18n";
import type { PublicUserProfile } from "@/features/users/services/publicUserProfileService";

const NS = "profile";

// Nhãn gốc tiếng Việt dùng làm defaultValue khi thiếu key trong namespace "profile".
const t = (key: string, defaultValue: string) => i18n.t(key, { ns: NS, defaultValue });

export type ProfileStat = { label: string; value: string; star?: boolean };

/**
 * Builds the visible stat tiles. Only real, backend-sourced numbers are shown.
 * The rating tile is omitted entirely when the user has no public reviews yet
 * (a missing rating is not the same as a zero rating).
 */
export function buildOwnerStats(profile: PublicUserProfile): ProfileStat[] {
  const stats: ProfileStat[] = [
    { label: t("completedTrips", "Chuyến hoàn thành"), value: profile.completedTripsAsOwner.toLocaleString("vi-VN") },
  ];

  if (profile.averageRating != null) {
    stats.push({ label: t("rating", "Điểm đánh giá"), value: profile.averageRating.toFixed(1), star: true });
  }

  stats.push(
    { label: t("vehiclesForRent", "Xe đang cho thuê"), value: profile.totalVehicles.toLocaleString("vi-VN") },
    { label: t("reviewsReceived", "Đánh giá nhận được"), value: profile.totalReviewsReceived.toLocaleString("vi-VN") },
  );

  return stats;
}

export function buildCustomerStats(profile: PublicUserProfile): ProfileStat[] {
  const stats: ProfileStat[] = [
    { label: t("completedTrips", "Chuyến hoàn thành"), value: profile.completedTripsAsCustomer.toLocaleString("vi-VN") },
  ];

  if (profile.averageRating != null) {
    stats.push({ label: t("rating", "Điểm đánh giá"), value: profile.averageRating.toFixed(1), star: true });
  }

  stats.push({ label: t("reviewsReceived", "Đánh giá nhận được"), value: profile.totalReviewsReceived.toLocaleString("vi-VN") });

  return stats;
}
