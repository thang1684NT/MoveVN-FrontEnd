import { defineConfig } from "@playwright/test";

// Pure contract checks only: no web server, browser, API or application database.
export default defineConfig({
  testDir: "./tests",
  testMatch: "availability-alerts.contract.spec.ts",
  workers: 1,
  reporter: "list",
});
