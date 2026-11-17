import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:5173";

/** Isolated API fixtures only: this suite never places real bookings or payments. */
export default defineConfig({
  ...base,
  testMatch: ["assistant*.spec.ts", "admin-assistant.spec.ts", "chat.spec.ts"],
  workers: 2,
  use: { ...base.use, baseURL },
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: "pnpm dev --host 127.0.0.1 --strictPort",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
