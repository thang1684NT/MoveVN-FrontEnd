import { defineConfig } from "@playwright/test";
import memberConfig from "./playwright.member-bookings.config";

export default defineConfig({
  ...memberConfig,
  testMatch: "vehicle-runtime.spec.ts",
  outputDir: "test-results/vehicle-runtime",
});
