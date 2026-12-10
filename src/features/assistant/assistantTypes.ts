/** Shared wire types have no React, HTTP or i18n runtime dependencies. */
export type AssistantLocale = "vi" | "en";
export type AssistantLifecycle = {
  replyLocale?: AssistantLocale;
  turnSequence?: number; stateVersion?: number; draftVersion?: number;
  acceptedAt?: string; startedAt?: string; deadlineAt?: string; completedAt?: string; serverNow?: string;
  phase?: string; projectionStatus?: string; businessStatus?: string; outcome?: string;
  diagnostics?: { code?: string; retryable?: boolean; retryAfterSeconds?: number; traceId?: string };
};
export type Conversation = { id: string; status: "BotActive" | "WaitingForStaff" | "StaffActive" | "Closed"; ticketId: number | null; createdAt: string };
export type AssistantSource = { id: number; version: number; title: string; slug: string; excerpt: string; contentType?: string };
export type ResourceCard = { id: number; brandName?: string; modelName?: string; vehicleName?: string; bookingCode?: string; featuredImage?: string; vehicleImage?: string; pricePerDay?: number; totalAmount?: number; status?: string; seatCount?: number; transmission?: string; fuelType?: string; areaName?: string; features?: string[]; totalDynamicPrice?: number | null; rentalDays?: number | null; quote?: { refundAmount: number; canCancel: boolean; policyMessage: string }; code?: string; name?: string; description?: string; discountType?: string; discountValue?: number; maxDiscountAmount?: number | null; minOrderAmount?: number | null; vehicleType?: string; endAt?: string; rating?: number; comment?: string; averageRating?: number; createdAt?: string };
export type AssistantAnswer = { selectedVehicle?: { id: number; name: string } | null; content: string; replyLocale?: AssistantLocale; rentalPeriod?: { startAt?: string; endAt?: string }; rentalPeriodIsSnapshot?: boolean; sources: AssistantSource[]; cards: { name: string; data: ResourceCard & { items?: ResourceCard[]; hasMore?: boolean; page?: number; lookupStatus?: string; availabilityChecked?: boolean; startDate?: string; endDate?: string; observedAt?: string } }[]; actions: { type: string; resourceId?: string }[]; blocks?: AssistantBlock[]; quickReplies?: string[] };
export type DraftSlots = { vehicleId?: number | null; startAt?: string | null; endAt?: string | null; pickupMode?: "self_pickup" | "delivery" | null; pickupAddress?: string | null; pickupLatitude?: number | null; pickupLongitude?: number | null; returnAddress?: string | null; returnLatitude?: number | null; returnLongitude?: number | null; promoCode?: string | null; customerNote?: string | null };
export type AssistantQuote = { quoteId: string; vehicleId: number; startAt: string; endAt: string; rental: number; rentalDiscount: number; promotionDiscount: number; total: number; deposit: number; securityDeposit: number; deliveryFee: number | null; deliveryDistanceKm?: number | null; expiresAt: string };
export type BookingDraft = { draftId: string; version: number; status: string; slots: DraftSlots; missing: string[]; quote: AssistantQuote | null; previousTotal: number | null; confirmToken: string | null; bookingId: number | null; expiresAt: string };
export type CancellationProposal = { kind: "cancel"; bookingId: number; quote: { refundAmount: number; forfeitedAmount: number; policyMessage: string }; confirmToken: string; expiresAt: string };
export type AssistantBlock = { type: string; data: Record<string, unknown> };
export type PaymentLink = { checkoutUrl: string; qrCode: string; orderCode: number; paymentLinkId: string };
export type ConfirmResult = { status: string; bookingId?: number; bookingCode?: string; payment?: PaymentLink; draft?: BookingDraft; message?: string };
export type AssistantReferenceContext = { vehicleId: number; source: "vehicle_detail" | "assistant_card"; sourceMessageId?: string };
export type AssistantSendOptions = { uiLocale?: AssistantLocale; context?: AssistantReferenceContext };
export type ConversationState = { replyLocale?: AssistantLocale; activeFilters: Record<string, unknown>; shownVehicles: { idx: number; id: number; pricePerDay: number }[]; focusVehicleId: number | null; slotEvidence?: Record<string, { precision?: string; sourceMessageId?: string; sourceTurnSequence?: number }> };
export type TimelineItem = AssistantLifecycle & { context?: AssistantReferenceContext; replyLocale?: AssistantLocale; id: string; role: "user" | "assistant" | "staff"; content: string; createdAt: string; status: string; answer: AssistantAnswer | null; requestId?: string; errorCode?: string | null };
export type MessageResult = AssistantLifecycle & { context?: AssistantReferenceContext; replyLocale?: AssistantLocale; id: string; status: string; errorCode: string | null; answer: AssistantAnswer | null };
