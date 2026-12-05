import { defineConfig } from "@playwright/test";
import turnaround from "./playwright.turnaround.config";

export default defineConfig({ ...turnaround, testMatch: "cancellation-payment.spec.ts" });
