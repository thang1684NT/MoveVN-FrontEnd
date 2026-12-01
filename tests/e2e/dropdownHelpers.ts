import type { Locator } from "@playwright/test";

export async function chooseDropdown(trigger: Locator, label: string) {
  await trigger.click();
  await trigger.page().locator("[data-dropdown-option]").filter({ hasText: label }).first().click();
}
