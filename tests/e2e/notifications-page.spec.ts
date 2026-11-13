import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, count = 17) {
  await page.addInitScript(() => {
    localStorage.setItem("movevn-lang", "en");
    localStorage.setItem("movevn_active_role", "Customer");
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "isolated-notifications-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 10, fullName: "Test customer", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
    }));
  });
  const state = {
    failRead: false,
    pages: [] as number[],
    notifications: Array.from({ length: count }, (_, i) => ({
      id: i + 1, type: "Booking", title: `Trip update ${i + 1}`,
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
      const items = state.notifications.filter(n => url.searchParams.get("unreadOnly") !== "true" || !n.isRead);
      state.pages.push(current);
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
