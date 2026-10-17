import { test, expect } from "@playwright/test";
import { calcPricePreview } from "../../src/features/booking/bookingPricing";
import priceCases from "../fixtures/booking-pricing.json" with { type: "json" };

for (const c of priceCases) {
  test(c.name, () => {
    expect(calcPricePreview(c.vehicle, c.days, c.quote, c.promo, c.delivery)).toEqual(c.expected);
  });
}
