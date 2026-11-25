export type VoucherWalletStatus =
  | "Available"
  | "Upcoming"
  | "ExpiredUnused"
  | "Used"
  | "AvailableToClaim"
  | "UpcomingToClaim"
  | "Blocked";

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
  status?: VoucherWalletStatus;
  statusLabel?: string;
  statusReasonCode?: string | null;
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

  // --- Snapshot fields (immutable copy of promotion terms at claim time) ---
  snapshotDiscountType?: "Fixed" | "Percentage";
  snapshotDiscountValue?: number;
  snapshotMaxDiscountAmount?: number;
  snapshotVehicleType?: "All" | "Motorbike" | "Car";
  snapshotWhoBears?: "System" | "Owner" | "Shared";
  snapshotOwnerBearsPercent?: number;
  snapshotMinOrderAmount?: number;
  snapshotStartAt?: string;
  snapshotEndAt?: string;
  // NEW: Operational state snapshot at claim time
  snapshotApprovalStatus?: string;
  snapshotIsActive?: boolean;
  snapshotOwnerId?: number | null;
  snapshotCreatedByUserId?: number | null;

  // Legacy claim flag (pre-migration claims have NULL snapshots)
  isLegacyClaim?: boolean;

  // --- Computed wallet status for UI ---
  status?: VoucherWalletStatus;
  statusLabel?: string;
  statusReasonCode?: string | null;
  isUsableNow?: boolean;
}

export interface EligibleVoucherForBooking extends VoucherClaimResponse {
  previewDiscount: number;
  previewFinalAmount: number;
  isEligible: boolean;
  ineligibilityReason?: string | null;
  ineligibilityReasonCode?: string | null;

  // Additional snapshot fields for eligibility
  snapshotApprovalStatus?: string;
  snapshotIsActive?: boolean;
  snapshotOwnerId?: number | null;
  snapshotCreatedByUserId?: number | null;
  isLegacyClaim?: boolean;
}
