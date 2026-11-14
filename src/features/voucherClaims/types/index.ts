export interface VoucherHuntItem {
  promotionId: number;
  code: string;
  name: string;
  description?: string;
  discountType: "Fixed" | "Percentage";
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderAmount?: number;
  vehicleType: "All" | "Motorbike" | "Car";
  startAt?: string;
  endAt?: string;
  maxUsageCount: number;
  usageCount: number;
  isClaimed: boolean;
}

/** Campaign-level warning codes returned by the wallet API. */
export type VoucherAvailabilityReasonCode =
  | "CampaignPaused"
  | "CampaignNotApproved"
  | "NoParticipatingOwner";

export interface VoucherClaimResponse {
  id: number;
  promotionId: number;
  code: string;
  name: string;
  description?: string;
  discountType: "Fixed" | "Percentage";
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderAmount?: number;
  vehicleType: "All" | "Motorbike" | "Car";
  startAt?: string;
  endAt?: string;
  maxUsageCount: number;
  usageCount: number;
  claimedAt: string;
  usedAt?: string;
  bookingId?: number;

  /** Campaign facts. Being in the wallet never implies "usable on every vehicle". */
  whoBears?: "System" | "Owner" | "Shared";
  ownerId?: number | null;
  ownerName?: string | null;
  isActive?: boolean;
  approvalStatus?: string;
  requiresOwnerOptIn?: boolean;
  acceptedOwnerCount?: number;
  totalOwnerCount?: number;
  availabilityReasonCode?: VoucherAvailabilityReasonCode | null;
  availabilityReason?: string | null;
}
