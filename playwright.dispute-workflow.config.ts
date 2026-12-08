import { defineConfig } from "@playwright/test";
import base from "./playwright.operations.config";

export default defineConfig({
  ...base,
  testMatch: ["dispute-workflow.spec.ts", "traffic-fine-ui.spec.ts", "booking-next-step-ui.spec.ts"],
  outputDir: "test-results/dispute-workflow",
  workers: 2,
  use: { ...base.use, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" },
});
