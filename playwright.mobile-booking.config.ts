import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e", testMatch: "mobile-booking-ui.spec.ts", timeout: 30000,
  use: { baseURL: "http://127.0.0.1:5284", channel: "chrome", timezoneId: "Asia/Ho_Chi_Minh" },
  projects: [{ name: "mobile-web", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium", channel: "chrome" } }],
  webServer: { command: "python -m http.server 5284 --bind 127.0.0.1 --directory ../MoveVN-Mobile/.expo/booking-parity-build", url: "http://127.0.0.1:5284", timeout: 30000, reuseExistingServer: false },
});
