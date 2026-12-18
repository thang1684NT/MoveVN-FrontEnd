export type CheckoutPaymentMethod = "Wallet" | "External";

export interface BookingVehicleDetails {
  year: number;
  variantName?: string | null;
  licensePlate?: string | null;
  isPublicListing: boolean;
  imageUrls: string[];
}

export interface BookingResponse {
  vehicleDetails?: BookingVehicleDetails | null;
  restrictionReason?: string | null;
  restrictionCode?: "Vehicle" | "Owner" | "Customer" | "ReviewRequired" | null;
  canCancelForRestriction?: boolean;
  isCustomerRestricted?: boolean;
  externalPendingSurchargeAmount?: number;
  externalPaidSurchargeAmount?: number;
  canCheckInNow?: boolean;
  checkInOpensAt?: string;
  checkInUnavailableReason?: string;
  outstandingSurchargeAmount?: number;
  id: number;
  bookingCode: string;
  customerId: number;
  customerName?: string | null;
  vehicleId: number;
  vehicleName?: string;
  vehicleType?: string | null;
  vehicleImage?: string;
  vehicleLicensePlate?: string | null;
  ownerId: number;
  ownerName?: string | null;
  startDate: string;
  endDate: string;
  totalDays: number;
  basePrice: number;
  discountPercent: number;
  discountAmount: number;
  platformFee: number;
  platformFeeType?: string;
  platformFeeValue?: number;
  depositAmount: number;
  /** Phương thức đã thanh toán cọc: "PayOS" | "Wallet"; null nếu chưa thanh toán. */
  depositPaymentMethod?: "PayOS" | "Wallet" | null;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  escrowAmount: number;
  escrowStatus: string;
  escrowHeldAt?: string;
  escrowSettledAt?: string;
  paymentDueAt?: string;
  customerReportedReturnAt?: string;
  returnedAt?: string;
  completedAt?: string;
  pickupConfirmedAt?: string | null;
  pickupAutomaticallyConfirmed?: boolean;
  actualReturnAt?: string | null;
  verifiedRentalPaidAmount?: number | null;
  directRentalReceivedAmount?: number | null;
  pickupAddress: string;
  returnAddress?: string;
  deliveryDistanceKm?: number | null;
  deliveryFee: number;
  customerNote?: string;
  status: string;
  riskScore?: number;
  riskLevel?: string;
  riskFactors?: string[];
  cancelReason?: string;
  cancellationPolicyTier?: string;
  cancellationRefundAmount: number;
  cancellationForfeitedAmount: number;
  cancellationOwnerCompensation: number;
  cancellationPlatformFee: number;
  securityDepositAmount: number;
  promotionId?: number;
  promotionCode?: string;
  promotionDiscount: number;
  hasLatePickupRisk?: boolean;
  latePickupAcceptedAt?: string | null;
  latePickupCompensatedAt?: string | null;
  latePickupCompensationHours: number;
  latePickupCompensationAmount: number;
  createdAt: string;
  updatedAt: string;
  statusHistory: BookingStatusHistoryDto[];
  pricingDetails: BookingPricingDetailResponse[];
  surchargeTerms: BookingSurchargeTermResponse[];
}

export interface BookingSurchargeTermResponse {
  id: number;
  feeType: string;
  name: string;
  description?: string;
  calculationMethod: string;
  unitPrice: number;
  includedKm?: number;
  allowanceScope?: string;
  lateGraceHours?: number;
  lateDayThresholdHours?: number;
  lateDailyRate?: number;
  maxAmount?: number;
  createdAt: string;
  vehicleSurchargePolicyId?: number;
}

export interface BookingPricingDetailResponse {
  rentalDate: string;
  basePrice: number;
  dateAdjustment: number;
  demandRate: number;
  demandAdjustment: number;
  idleDays: number;
  idleAdjustment: number;
  totalAdjustment: number;
  finalMultiplier: number;
  finalDailyPrice: number;
  appliedRuleNames: string[];
}

export interface BookingStatusHistoryDto {
  fromStatus?: string;
  toStatus: string;
  changedBy?: number;
  note?: string;
  createdAt: string;
}

export interface BookingCancellationQuote {
  bookingId: number;
  canCancel: boolean;
  hasPaidDeposit: boolean;
  paidDepositAmount: number;
  refundPercent: number;
  refundAmount: number;
  forfeitedAmount: number;
  hoursBeforePickup: number;
  policyMessage: string;
}

export interface CreateBookingRequest {
  quoteId?: string;
  vehicleId: number;
  startDate: string;
  endDate: string;
  pickupAddress: string;
  returnAddress?: string;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  returnLatitude?: number | null;
  returnLongitude?: number | null;
  customerNote?: string;
  promotionCode?: string;
  voucherClaimId?: number;
}

export interface ApproveBookingRequest {
  approve: boolean;
  reason?: string;
}

export interface RejectBookingRequest {
  reason: string;
}

export interface BookingListRequest {
  financialStatus?: string;
  status?: string;
  keyword?: string;
  fromDate?: string;
  toDate?: string;
  fromAt?: string;
  toAt?: string;
  dateBasis?: BookingDateBasis;
  vehicleType?: string;
  depositStatus?: string;
  stage?: string;
  queue?: string;
  sortBy?: string;
  page?: number;
  pageSize?: number;
}

export type BookingDateBasis = "RentalPeriod" | "ScheduledPickup" | "ScheduledReturn" | "RecordedRental" | "PickupConfirmed" | "ActualReturn" | "Created";

export interface BookingOperationsSummary {
  asOfUtc: string;
  pending: number;
  pickupToday: number;
  returnToday: number;
  overdue: number;
}

export interface CheckInOutImageResponse {
  id: number;
  bookingId: number;
  inspectionId?: number;
  imageUrl: string;
  imageType: string;
  photoCategory?: string | null;
  uploadedBy: number;
  createdAt: string;
}

export interface InspectionReportResponse {
  activeDispute?: { id: number; updatedAt: string; canWithdraw: boolean } | null;
  previousCheckIns?: InspectionReportResponse[];
  displayVersion?: number;
  requiresRevision?: boolean;
  revisionReason?: string;
  externalPendingSurchargeAmount?: number;
  externalPaidSurchargeAmount?: number;
  initialOdometerKm?: number;
  additionalSurcharges?: CheckoutSurchargeItem[];
  version: number;
  revisions?: Array<{ version: number; changedBy: number; reason: string; snapshotJson: string; createdAt: string }>;
  actualReturnAt?: string;
  lateReturnFee?: number;
  lateReturnHours?: number;
  lateReturnFeeStatus?: string;
  lateReturnFeeNote?: string;
  proposedLateReturnFee?: number;
  excessMileageFee?: number;
  travelledKm?: number;
  includedKm?: number;
  excessKm?: number;
  pendingSurchargeAmount?: number;
  paidSurchargeAmount?: number;
  outstandingSurchargeAmount?: number;
  id: number;
  bookingId: number;
  type: string;
  createdByUserId: number;
  odometerKm?: number;
  fuelLevel?: string;
  damageNoted: boolean;
  damageDescription?: string;
  reportPdfUrl?: string;
  customerSignatureUrl?: string;
  isCustomerConfirmed: boolean;
  createdAt: string;
  images: CheckInOutImageResponse[];
}

export interface CheckoutSurchargeSelection { termId: number; quantity: number; note: string }
export interface CheckoutSurchargeItem extends CheckoutSurchargeSelection { name: string; unitPrice: number; amount: number }

export interface OwnerFinancialAlerts {
  heldBookings: number;
  outstandingSurchargeBookings: number;
  pendingWithdrawals: number;
}
