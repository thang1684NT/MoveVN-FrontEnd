import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "member-booking-list.spec.ts",
  timeout: 30_000,
  workers: 2,
  reporter: [["list"]],
  outputDir: "test-results/member-bookings",
  use: {
    baseURL: "http://localhost:5173",
    channel: "chrome",
    viewport: { width: 1440, height: 1000 },
    timezoneId: "Asia/Ho_Chi_Minh",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
  },
});
