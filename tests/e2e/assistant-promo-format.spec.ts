import { test, expect } from "@playwright/test";
import { formatPromoDiscount } from "../../src/features/assistant/promoDiscount";

const money = (amount: number) => `${amount.toLocaleString("vi-VN")}đ`;

test("percentage voucher renders as a percentage, not an amount", () => {
  expect(formatPromoDiscount({
    discountType: "Percentage",
    discountValue: 20,
    maxDiscountAmount: 50_000,
  }, money)).toBe("Giảm 20% (tối đa 50.000đ)");
});

test("percentage voucher without cap renders just the percent", () => {
  expect(formatPromoDiscount({
    discountType: "Percentage",
    discountValue: 15,
  }, money)).toBe("Giảm 15%");
});

test("fixed voucher renders as money", () => {
  expect(formatPromoDiscount({
    discountType: "Fixed",
    discountValue: 20_000,
  }, money)).toBe("Giảm 20.000đ");
});
