export type PlatformFeeLike = {
  feeType: string;
  feeValue: number;
  minFee?: number | null;
  maxFee?: number | null;
};

export type PlatformFeeClamp = "min" | "max" | null;

export type PlatformFeeBreakdown = {
  /** Fee produced by the formula before the min/max clamp. */
  raw: number;
  /** Fee actually charged after the clamp. */
  total: number;
  /** Amount the owner receives for the sample order. */
  ownerShare: number;
  clamp: PlatformFeeClamp;
};

/**
 * Mirrors the backend platform-fee rule: percentage of the order total or a fixed
 * amount, then clamped into [minFee, maxFee] when those bounds are configured.
 * Uses 0 to mean "bound not configured", matching the admin form behaviour.
 */
export function calculatePlatformFee(fee: PlatformFeeLike, amount: number): PlatformFeeBreakdown {
  const safeAmount = Number.isFinite(amount) ? Math.max(amount, 0) : 0;
  const value = Number.isFinite(fee.feeValue) ? Math.max(fee.feeValue, 0) : 0;
  const raw = fee.feeType === "Percentage" ? (safeAmount * value) / 100 : value;
  const min = fee.minFee != null && fee.minFee > 0 ? fee.minFee : null;
  const max = fee.maxFee != null && fee.maxFee > 0 ? fee.maxFee : null;

  let total = raw;
  let clamp: PlatformFeeClamp = null;
  if (min != null && total < min) {
    total = min;
    clamp = "min";
  } else if (max != null && total > max) {
    total = max;
    clamp = "max";
  }

  return { raw, total, ownerShare: Math.max(safeAmount - total, 0), clamp };
}
