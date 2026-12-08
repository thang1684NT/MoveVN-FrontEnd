import { defineConfig } from "@playwright/test";
import memberConfig from "./playwright.member-bookings.config";

export default defineConfig({
  ...memberConfig,
  testMatch: "account-reviews.spec.ts",
  outputDir: "test-results/account-reviews",
});
