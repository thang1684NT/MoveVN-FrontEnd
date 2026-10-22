import { defineConfig } from "@playwright/test";
import turnaround from "./playwright.turnaround.config";

export default defineConfig({ ...turnaround, testMatch: ["checkout-revision-ui.spec.ts", "booking-pricing.spec.ts"] });
