import { defineConfig } from "@playwright/test";
import base from "./playwright.turnaround.config";

export default defineConfig({
  ...base,
  workers: 1,
  testMatch: "wallet-banks.spec.ts",
  use: { ...base.use, baseURL: "http://127.0.0.1:5286" },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5286 --strictPort",
    url: "http://127.0.0.1:5286",
    timeout: 60_000,
    reuseExistingServer: false,
  },
});
