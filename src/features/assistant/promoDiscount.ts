/**
 * Format a promotion card discount for the assistant widget.
 *
 * Backend Promotion.DiscountType is "Percentage" | "Fixed". The widget used to
 * compare against "Percent", so a 20% voucher rendered as "Giảm 20đ". Keep this
 * pure and exported so the wording is covered by a regression test.
 */
export interface PromoDiscountLike {
  discountType?: string | null;
  discountValue?: number | null;
  maxDiscountAmount?: number | null;
}

export function formatPromoDiscount(
  card: PromoDiscountLike,
  money: (amount: number) => string,
): string {
  if (card.discountType === "Percentage") {
    const cap = card.maxDiscountAmount
      ? ` (tối đa ${money(card.maxDiscountAmount)})`
      : "";
    return `Giảm ${card.discountValue ?? 0}%${cap}`;
  }
  return `Giảm ${money(card.discountValue ?? 0)}`;
}
