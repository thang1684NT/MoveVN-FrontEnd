type PriceVehicle = { pricePerDay: number; depositPercent?: number | null; platformFeeType?: string | null; platformFeeValue?: number | null; platformFeeMinFee?: number | null; platformFeeMaxFee?: number | null };
const discountTiers: { min: number; max: number; pct: number }[] = [
  // Must stay in sync with PromotionDiscountCalculator.RentalDiscountPercent
  // on the backend, otherwise the preview and the charged amount disagree.
  { min: 3, max: 4, pct: 5 },
  { min: 5, max: 6, pct: 10 },
  { min: 7, max: 29, pct: 15 },
  { min: 30, max: Infinity, pct: 25 },
];

export function getDiscountPercent(days: number) {
  for (const t of discountTiers) {
    if (days >= t.min && days <= t.max) return t.pct;
  }
  return 0;
}

export function calcPricePreview(vehicle: PriceVehicle, totalDays: number, quote: { totalDynamicPrice: number } | null, promoDiscount: number, deliveryAmount: number) {
    if (totalDays <= 0) return null;
    const base = quote?.totalDynamicPrice ?? vehicle.pricePerDay * totalDays;
    const discPct = getDiscountPercent(totalDays);
    const discAmt = Math.round(base * discPct / 100);
    const afterDisc = base - discAmt;
    const promoAmt = promoDiscount;
    const deliveryFee = deliveryAmount;
    const total = Math.max(afterDisc - promoAmt, 0) + deliveryFee;

    // Phí nền tảng tính trên số tiền TRƯỚC áp voucher và TRƯỚC phí giao xe,
    // khớp với BookingService.CalculatePlatformFee trên backend
    // (tính trên afterDiscount, trước khi trừ voucher và cộng phí giao).
    const feeBase = afterDisc;
    const feeValue = vehicle.platformFeeValue ?? 10;
    const fee = vehicle.platformFeeType === "Fixed"
        ? Math.min(Math.max(feeValue, vehicle.platformFeeMinFee ?? 0), vehicle.platformFeeMaxFee ?? Infinity)
        : Math.round(Math.min(Math.max(feeBase * feeValue / 100, vehicle.platformFeeMinFee ?? 0), vehicle.platformFeeMaxFee ?? feeBase));
    const depositPercent = Math.max(20, vehicle.depositPercent || 0);
    const deposit = Math.round(total * depositPercent / 100);
    const remaining = Math.max(total - deposit, 0);
    return { base, discPct, discAmt, fee, deposit, depositPercent, remaining, total, deliveryFee };
}
