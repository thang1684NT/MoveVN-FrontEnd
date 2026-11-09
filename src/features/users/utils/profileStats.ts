import i18n from "@/i18n";
import { getFormatLocale } from "@/i18n/formatLocale";
import type { PublicUserProfile } from "@/features/users/services/publicUserProfileService";

const NS = "profile";

const t = (key: string) => i18n.t(key, { ns: NS });

export type ProfileStat = { label: string; value: string; star?: boolean };

/**
 * Builds the visible stat tiles. Only real, backend-sourced numbers are shown.
 * The rating tile is omitted entirely when the user has no public reviews yet
 * (a missing rating is not the same as a zero rating).
 */
export function buildOwnerStats(profile: PublicUserProfile): ProfileStat[] {
  const stats: ProfileStat[] = [
    { label: t("completedTrips"), value: profile.completedTripsAsOwner.toLocaleString(getFormatLocale()) },
  ];

  if (profile.averageRating != null) {
    stats.push({ label: t("rating"), value: profile.averageRating.toFixed(1), star: true });
  }

  stats.push(
    { label: t("vehiclesForRent"), value: profile.totalVehicles.toLocaleString(getFormatLocale()) },
    { label: t("reviewsReceived"), value: profile.totalReviewsReceived.toLocaleString(getFormatLocale()) },
  );

  return stats;
}

export function buildCustomerStats(profile: PublicUserProfile): ProfileStat[] {
  const stats: ProfileStat[] = [
    { label: t("completedTrips"), value: profile.completedTripsAsCustomer.toLocaleString(getFormatLocale()) },
  ];

  if (profile.averageRating != null) {
    stats.push({ label: t("rating"), value: profile.averageRating.toFixed(1), star: true });
  }

  stats.push({ label: t("reviewsReceived"), value: profile.totalReviewsReceived.toLocaleString(getFormatLocale()) });

  return stats;
}
