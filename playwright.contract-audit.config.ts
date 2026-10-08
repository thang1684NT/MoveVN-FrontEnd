import { defineConfig } from "@playwright/test";
import base from "./playwright.turnaround.config";

export default defineConfig({ ...base, testMatch: "contract-audit-ui.spec.ts" });
