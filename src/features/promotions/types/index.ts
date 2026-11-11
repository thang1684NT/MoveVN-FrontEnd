export type PromotionScope =
  | "System"
  | "OwnerSpecific"
  | "GlobalOwnerCampaign"
  | "GlobalSharedCampaign";

export type PromotionParticipationStatus = "Pending" | "Accepted" | "Rejected" | "Withdrawn";

export interface Promotion {
  id: number;
  code: string;
  name: string;
  description?: string;
  discountType: "Fixed" | "Percentage";
  discountValue: number;
  maxDiscountAmount?: number;
  minOrderAmount?: number;
  vehicleType: "All" | "Motorbike" | "Car";
  whoBears: "System" | "Owner" | "Shared";
  ownerBearsPercent?: number;
  ownerId?: number;
  ownerName?: string;
  startAt: string;
  endAt?: string;
  maxUsageCount: number;
  usageCount: number;
  isActive: boolean;
  /**
   * PendingAdmin: an admin created a platform-funded (System/Shared) voucher and a
   * DIFFERENT admin must approve it before it reaches owners or goes live.
   */
  approvalStatus: "Approved" | "Pending" | "PendingAdmin" | "Rejected";
  createdByRole: "Admin" | "Owner";
  /** Admin account that created the voucher; null for legacy/owner-created rows. */
  createdByUserId?: number | null;
  createdAt: string;

  /** Read-only scope projection computed by the backend. */
  scope?: PromotionScope;
  /** Current owner's opt-in status for a global campaign (owner endpoints only). */
  participationStatus?: PromotionParticipationStatus;
  acceptedOwnerCount?: number;
  rejectedOwnerCount?: number;
  withdrawnOwnerCount?: number;
  pendingOwnerCount?: number;
}

export interface PromotionOwnerOption {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
}

export interface PromotionParticipation {
  promotionId: number;
  ownerId: number;
  status: PromotionParticipationStatus;
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  withdrawnAt?: string | null;
  updatedAt: string;
}

export interface ApplyPromotionResponse {
  success: boolean;
  message?: string;
  promotionId: number;
  code: string;
  discountAmount: number;
  systemPaidAmount: number;
  ownerPaidAmount: number;
  finalAmount: number;
  /** Rental amount the discount was computed on (server-priced when dates were sent). */
  rentalAmount: number;
  /** True when `rentalAmount` came from the server pricing quote, not the client. */
  pricedByServer: boolean;
}

export interface PromotionUsage {
  id: number;
  promotionId: number;
  bookingId: number;
  bookingCode?: string;
  userId: number;
  userName?: string;
  discountAmount: number;
  systemPaidAmount: number;
  ownerPaidAmount: number;
  /** Immutable snapshot of who bore the discount. */
  whoBears?: "System" | "Owner" | "Shared" | null;
  /** Owner the OwnerShare was attributed to (null for System-only). */
  promotionOwnerId?: number | null;
  createdAt: string;
  isReleased: boolean;
  releasedAt?: string | null;
  releaseReason?: string | null;
}

export interface SponsorObligationLine {
  id: number;
  promotionId: number;
  promotionCode: string | null;
  sponsorType: "Owner" | "System" | "Shared" | string;
  discountAmount: number;
  ownerShare: number;
  obligatedAmount: number;
  eligibleAmount: number;
  paidAmount: number;
  cancelledAmount: number;
  status: string;
}

export interface BookingSponsorStatement {
  bookingId: number;
  attributedDiscount: number;
  attributedOwnerShare: number;
  attributedSystemShare: number;
  verifiedCollected: number;
  sponsorPaid: number | null;
  sponsorPaidStatus: "NotTracked" | "Tracked" | string;
  obligations: SponsorObligationLine[];
  // D1-A / D2-A / D3-A reconciliation
  voucherApplied: number;
  ownerShareOfVoucher: number;
  platformShareOfVoucher: number;
  voucherCancelled: boolean;
  sponsorObligationAmount: number;
  sponsorPaidAmount: number;
  sponsorRemainingToPay: number;
  platformFeeDue: number;
  platformFeeCollected: number;
  feeReceivableDue: number;
  feeReceivableCollected: number;
  feeReceivableWaived: number;
  feeReceivableOutstanding: number;
  feeReceivableStatus: string | null;
  escrowStatus: string | null;
  escrowAmount: number;
  escrowSettledAt: string | null;
  payoutStatus: string;
}

export interface SponsorBudgetSnapshot {
  featureEnabled: boolean;
  recordObligationEnabled: boolean;
  budgetTotal: number;
  budgetCommitted: number;
  budgetSpent: number;
  budgetRemaining: number;
  budgetPeriodDays: number;
  periodStart: string;
  maxPerVoucher: number;
}

export interface FeeReceivablePayment {
  id: number;
  amount: number;
  method: string;
  referenceId: number | null;
  note: string | null;
  createdAt: string;
}

export interface FeeReceivable {
  id: number;
  bookingId: number;
  ownerId: number;
  amountDue: number;
  amountCollected: number;
  amountOutstanding: number;
  status: string;
  payments: FeeReceivablePayment[];
}

export interface SponsorAttributionSummary {
  promotionId: number;
  usageCount: number;
  bookingCount: number;
  totalDiscountAmount: number;
  totalSystemShare: number;
  totalOwnerShare: number;
}
