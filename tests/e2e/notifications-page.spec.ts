import { expect, test, type Page } from "@playwright/test";

async function chooseCategory(page: Page, label: string) {
  await page.getByRole("button", { name: /^Notification type:/ }).click();
  await page.getByRole("listbox", { name: "Notification type", exact: true }).getByRole("option", { name: label, exact: true }).click();
}

async function setup(page: Page, count = 17) {
  await page.addInitScript((dark) => {
    localStorage.setItem("movevn-lang", "en");
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn_active_role", "Customer");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "isolated-notifications-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 10, fullName: "Test customer", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
    }));
  }, test.info().project.name.includes("dark"));
  const state = {
    failRead: false,
    pages: [] as number[],
    queries: [] as string[],
    notifications: Array.from({ length: count }, (_, i) => ({
      id: i + 1, type: "Booking", category: "booking", title: `Trip update ${i + 1}`,
      body: `BK20261112001: Full notification ${i + 1}.\nThis entire message is available in the reading pane.`,
      isRead: false, channel: "InApp", createdAt: "2026-11-12T03:00:00Z",
      dataJson: JSON.stringify({ targetPath: "/customer/bookings/123" }),
    })),
  };
  await page.route("**/hubs/**", route => route.fulfill({ json: { availableTransports: [] } }));
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    let data: unknown = { items: [], totalCount: 0, unreadCount: 0 };
    if (path === "/api/notifications/unread-count") data = { unreadCount: state.notifications.filter(n => !n.isRead).length };
    else if (route.request().method() === "PUT" && path === "/api/notifications/read-all") {
      state.notifications.forEach(n => { n.isRead = true; });
      data = { updatedCount: state.notifications.length };
    } else if (route.request().method() === "PUT" && /^\/api\/notifications\/\d+\/read$/.test(path)) {
      if (state.failRead) {
        await route.fulfill({ status: 503, json: { success: false, message: "Temporary failure" } });
        return;
      }
      const item = state.notifications.find(n => n.id === Number(path.split("/")[3]));
      if (item) item.isRead = true;
      data = item;
    } else if (path === "/api/notifications") {
      const current = Number(url.searchParams.get("page") || 1);
      const size = Number(url.searchParams.get("pageSize") || 15);
      const category = url.searchParams.get("category");
      const items = state.notifications.filter(n => (!category || category === n.category) && (url.searchParams.get("unreadOnly") !== "true" || !n.isRead));
      state.pages.push(current);
      state.queries.push(url.search);
      data = { items: items.slice((current - 1) * size, current * size), totalCount: items.length, totalPages: Math.ceil(items.length / size), page: current, pageSize: size };
    }
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto("/notifications");
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(Math.min(15, count));
  return state;
}

test("opens full content without navigating away and marks the notification read", async ({ page }) => {
  const state = await setup(page);
  await page.locator(".notifications-inbox-row").first().click();
  await expect(page.getByRole("heading", { name: "Trip update 1", exact: true })).toBeVisible();
  await expect(page.locator(".notifications-detail-body")).toContainText("This entire message is available in the reading pane.");
  await expect(page.locator(".notifications-detail-time")).toContainText("Read");
  await expect(page.getByRole("link", { name: "Open related content" })).toHaveAttribute("href", "/customer/bookings/123");
  expect(state.notifications[0].isRead).toBe(true);
  await expect(page).toHaveURL(/\/notifications$/);
});

test("unread results clamp to the previous page after marking the final page read", async ({ page }) => {
  await setup(page, 16);
  await page.getByRole("button", { name: /^Unread/ }).click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(1);
  await page.locator(".notifications-inbox-row").click();
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(15);
  // On a small screen, return from the reading pane before interacting with the list.
  if (await page.getByRole("button", { name: "Back to notifications", exact: true }).isVisible()) {
    await page.getByRole("button", { name: "Back to notifications", exact: true }).click();
  }
  await page.getByRole("button", { name: "Mark all read", exact: true }).click();
  await expect(page.locator(".notifications-inbox-empty")).toContainText("No unread notifications left");
});

test("a failed read keeps the message readable and offers retry", async ({ page }) => {
  const state = await setup(page, 1);
  state.failRead = true;
  await page.locator(".notifications-inbox-row").click();
  await expect(page.getByRole("alert")).toContainText("Couldn't mark this notification as read");
  await expect(page.locator(".notifications-detail-body")).toContainText("Full notification 1");
  expect(state.notifications[0].isRead).toBe(false);
  state.failRead = false;
  await page.getByRole("button", { name: "Mark as read", exact: true }).click();
  await expect(page.locator(".notifications-detail-time")).toContainText("Read");
});

test("view all from the bell opens the full notification page", async ({ page }) => {
  await setup(page, 1);
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  await page.getByRole("button", { name: "View all notifications", exact: true }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(1);
});

test("category filtering resets pagination, combines with unread and keeps the global unread count", async ({ page }, info) => {
  const state = await setup(page, 17);
  const payment = state.notifications[16];
  payment.type = "Payment";
  payment.category = "payment";
  payment.title = "Payment complete";
  state.notifications[0].isRead = true;
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(2);
  await chooseCategory(page, "Payment");
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(1);
  await expect(page.locator(".notifications-inbox-row")).toContainText("Payment complete");
  await expect.poll(() => state.queries.some(query => new URLSearchParams(query).get("category") === "payment" && new URLSearchParams(query).get("page") === "1")).toBe(true);
  await expect(page.locator(".notifications-page-heading")).toContainText("16 unread notifications");
  await page.getByRole("button", { name: /^Unread/ }).click();
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(1);
  await expect.poll(() => state.queries.some(query => new URLSearchParams(query).get("category") === "payment" && new URLSearchParams(query).get("unreadOnly") === "true")).toBe(true);
  await page.screenshot({ path: info.outputPath("notification-category.png"), fullPage: true });
  await page.locator(".notifications-inbox-row").click();
  await expect(page.getByRole("heading", { name: "Payment complete", exact: true })).toBeVisible();
  await expect(page.locator(".notifications-detail-meta")).toContainText("Payment");
  expect(state.notifications[16].isRead).toBe(true);
  if (await page.getByRole("button", { name: "Back to notifications", exact: true }).isVisible())
    await page.getByRole("button", { name: "Back to notifications", exact: true }).click();
  await expect(page.locator(".notifications-inbox-empty")).toContainText("No matching notifications");
  await chooseCategory(page, "All notification types");
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(15);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("mark all read retains its existing account-wide behavior while a category is selected", async ({ page }) => {
  const state = await setup(page, 2);
  state.notifications[1].type = "SupportTicket";
  state.notifications[1].category = "support";
  await chooseCategory(page, "Rental trip");
  await expect(page.locator(".notifications-inbox-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Mark all read", exact: true }).click();
  await expect(page.locator(".notifications-page-heading")).toContainText("You're all caught up");
  expect(state.notifications.every(item => item.isRead)).toBe(true);
  await expect(page.getByRole("button", { name: /^Notification type:/ })).toHaveText("Rental trip");
});

test("notification type dropdown supports keyboard, dismisses without filtering and fits the viewport", async ({ page }, info) => {
  const state = await setup(page, 2);
  const trigger = page.getByRole("button", { name: /^Notification type:/ });
  const menu = page.getByRole("listbox", { name: "Notification type", exact: true });
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("option", { selected: true })).toHaveText("All notification types");
  await expect(menu.getByRole("option")).toHaveCount(7);
  const bounds = await menu.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: info.outputPath("notification-type-dropdown.png") });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveText("Rental trip");
  await expect(trigger).toBeFocused();
  await expect(menu).toHaveCount(0);
  await expect.poll(() => state.queries.some(query => new URLSearchParams(query).get("category") === "booking")).toBe(true);
  const queryCount = state.queries.length;
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("heading", { name: "Notifications", exact: true }).click();
  await expect(menu).toHaveCount(0);
  expect(state.queries).toHaveLength(queryCount);
  expect(state.notifications.every(item => !item.isRead)).toBe(true);
});
