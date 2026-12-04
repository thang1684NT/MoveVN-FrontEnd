import { test, expect } from "@playwright/test";

test("vehicle selection follows the chat through followups, reload, explicit switching and clearing", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("movevn-lang", "en");
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "ui-test-only", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 1, fullName: "Test customer", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true } }));
  });
  const conversation = { id: "2bd3d5ec-3860-41ee-ab30-1a0d4b5aebaf", status: "BotActive", ticketId: null, createdAt: "2026-12-04T00:00:00Z" };
  let selectedVehicle: { id: number; name: string } | null = { id: 12, name: "Toyota Vios" };
  const cards = [{ name: "vehicles.search", data: { items: [{ id: 12, vehicleName: "Toyota Vios" }, { id: 27, vehicleName: "Mazda 3" }] } }];
  const rows: unknown[] = [{ id: "assistant:initial", requestId: "4632c6f8-f8bb-4714-a9b5-cd1db0e2df9e", role: "assistant", status: "Completed", content: "Your selected vehicle", createdAt: "2026-12-04T00:00:01Z", answer: { content: "Your selected vehicle", replyLocale: "en", selectedVehicle, cards, sources: [], actions: [] } }];
  const posts: any[] = [];
  await page.route("**/api/**", async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    let data: unknown = [];
    if (path === "/api/assistant/conversations") data = { items: [conversation], totalCount: 1 };
    else if (path.includes("/assistant/") && path.endsWith("/messages")) {
      if (request.method() === "POST") {
        const input = request.postDataJSON(); posts.push(input);
        if (input.context?.vehicleId === 27) selectedVehicle = { id: 27, name: "Mazda 3" };
        if (input.content === "Clear selected vehicle") selectedVehicle = null;
        const id = `request-${posts.length}`;
        const answer = { content: selectedVehicle ? "We are still discussing your selected car." : "Vehicle selection cleared.", replyLocale: "en", selectedVehicle, cards: [], sources: [], actions: [] };
        rows.push({ id: `user:${id}`, requestId: id, role: "user", status: "Completed", content: input.content, answer: null, createdAt: new Date().toISOString() }, { id: `assistant:${id}`, requestId: id, role: "assistant", status: "Completed", content: answer.content, answer, createdAt: new Date().toISOString() });
        data = { id, status: "Completed", answer, errorCode: null };
      } else data = { items: rows, totalCount: rows.length, page: 1, pageSize: 50 };
    } else if (path.includes("notifications")) data = { unreadCount: 0, items: [], totalCount: 0 };
    await route.fulfill({ json: { status: true, data } });
  });
  const open = async () => {
    await page.goto("/how-it-works");
    await page.getByRole("button", { name: "Open MoveVN chat", exact: true }).click();
    await page.getByRole("button", { name: "Open MoveVN AI assistant", exact: true }).click();
  };
  await open();
  const selection = page.getByLabel("Selected vehicle", { exact: true });
  await expect(selection).toContainText("Toyota Vios");
  await page.getByRole("article", { name: "Car Mazda 3", exact: true }).getByRole("button", { name: "Ask about this car", exact: true }).click();
  await expect(selection).toContainText("Mazda 3");
  expect(posts[0].context.vehicleId).toBe(27);
  await page.getByRole("textbox", { name: "Message the assistant" }).fill("Where do I collect it?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect.poll(() => posts.length).toBe(2);
  await expect(selection).toContainText("Mazda 3");
  await page.reload();
  await page.getByRole("button", { name: "Open MoveVN chat", exact: true }).click();
  await page.getByRole("button", { name: "Open MoveVN AI assistant", exact: true }).click();
  await expect(selection).toContainText("Mazda 3");
  await page.getByRole("button", { name: "Clear selected vehicle", exact: true }).click();
  await expect(selection).toHaveCount(0);
});
