import { defineConfig } from "@playwright/test";
import base from "./playwright.turnaround.config";

export default defineConfig({
  ...base,
  testMatch: "payos-qr.spec.ts",
  workers: 1,
  use: { ...base.use, baseURL: "http://127.0.0.1:5291" },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5291 --strictPort",
    url: "http://127.0.0.1:5291", timeout: 60_000, reuseExistingServer: false,
  },
});
