import { defineConfig } from "@playwright/test";
import turnaround from "./playwright.turnaround.config";

export default defineConfig({ ...turnaround, use: { ...turnaround.use, locale: "vi-VN" }, testMatch: ["checkout-revision-ui.spec.ts", "booking-pricing.spec.ts"] });
