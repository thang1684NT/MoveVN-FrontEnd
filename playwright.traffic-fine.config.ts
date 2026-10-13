import { defineConfig } from "@playwright/test";
import base from "./playwright.turnaround.config";
export default defineConfig({ ...base, workers: 1, testMatch: "traffic-fine-ui.spec.ts" });
