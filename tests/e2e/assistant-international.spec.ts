import { test, expect, type Page } from "@playwright/test";

const conversationId = "2bd3d5ec-3860-41ee-ab30-1a0d4b5aebaf";
const requestId = "4632c6f8-f8bb-4714-a9b5-cd1db0e2df9e";
const car = { id: 12, vehicleName: "Toyota Vios", seatCount: 5, transmission: "Số tự động", fuelType: "Gasoline", pricePerDay: 700000 };

async function setup(page: Page, dates = false, syncFormDates = false, options: { siteLocale?: "vi" | "en"; secondCar?: boolean } = {}) {
  const siteLocale = options.siteLocale ?? "en";
  await page.addInitScript(locale => {
    localStorage.setItem("movevn-lang", locale);
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "ui-test-only", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 1, fullName: "Test customer", email: "test@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true } }));
  }, siteLocale);
  const answer = { content: "Here is a matching car. These are indicative prices.", replyLocale: "en", sources: [], actions: [{ type: "OpenVehicle", resourceId: "12" }, { type: "OpenBooking", resourceId: "../admin" }], cards: [{ name: "vehicles.search", data: { items: [car], availabilityChecked: false, startDate: "2090-06-20", endDate: "2090-06-22" } }] };
  if (options.secondCar) answer.cards[0].data.items.push({ ...car, id: 27, vehicleName: "Mazda 3" });
  const rows: unknown[] = dates ? [{ id: "old", requestId, role: "assistant", content: answer.content, status: "Completed", createdAt: "2090-01-01T00:00:00Z", answer }, { id: "new", role: "assistant", status: "Completed", content: "Your new dates are saved.", createdAt: "2090-01-01T00:00:01Z", answer: { content: "Your new dates are saved.", replyLocale: "en", rentalPeriod: { startAt: "2090-06-21", endAt: "2090-06-23" }, cards: [], actions: [], sources: [] } }] : [];
  const posts: { path: string; body: Record<string, unknown> }[] = [];
  let notify: (() => void) | undefined;
  await page.route("**/hubs/chat/negotiate*", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "international-test", connectionToken: "international-test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.routeWebSocket("**/hubs/chat?*", socket => {
    socket.onMessage(message => { if (String(message).includes('"protocol"')) socket.send("{}\u001e"); });
    notify = () => socket.send(JSON.stringify({ type: 1, target: "AssistantUpdated", arguments: [{ conversationId, status: "DraftUpdated" }] }) + "\u001e");
  });
  let draft: Record<string, unknown> = { draftId: "draft", version: 1, slots: { vehicleId: 12 }, missing: ["startAt", "endAt"], status: "Collecting", bookingId: null, quote: null, confirmToken: null };
  const state = { activeFilters: { startAt: "2090-06-21T08:00:00+07:00", endAt: "2090-06-23T08:00:00+07:00" }, slotEvidence: { startAt: { precision: "DateOnly" }, endAt: { precision: "DateOnly" } }, focusVehicleId: 12, shownVehicles: [] };
  let stateReads = 0;
  await page.route("**/api/**", async route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    let data: unknown = [];
    const conversation = { id: conversationId, status: "BotActive", ticketId: null, createdAt: "2026-01-01T00:00:00Z" };
    if (request.method() !== "GET") posts.push({ path, body: request.postDataJSON() });
    if (path === "/api/assistant/conversations") data = request.method() === "GET" ? { items: [conversation], totalCount: 1 } : conversation;
    else if (path.endsWith("/messages") && path.includes("/assistant/")) {
      if (request.method() === "POST") {
        const turnId = posts.filter(p => p.path.endsWith("/messages")).length === 1 ? requestId : "5632c6f8-f8bb-4714-a9b5-cd1db0e2df9e";
        const reply = request.postDataJSON().content.startsWith("Vui lòng") ? { ...answer, content: "Mình sẽ trả lời bằng tiếng Việt.", replyLocale: "vi" } : answer;
        rows.push({ id: `user:${turnId}`, requestId: turnId, role: "user", content: request.postDataJSON().content, status: "Completed", createdAt: "2090-01-01T00:00:00Z", answer: null }, { id: `assistant:${turnId}`, requestId: turnId, role: "assistant", content: reply.content, status: "Completed", createdAt: "2090-01-01T00:00:01Z", answer: reply });
        data = { id: turnId, status: "Completed", replyLocale: reply.replyLocale, errorCode: null, answer: reply };
      } else data = { items: rows, totalCount: rows.length, page: 1, pageSize: 50 };
    } else if (path.endsWith("/state")) { stateReads++; data = state; }
    else if (path.endsWith("/draft")) {
      if (request.method() !== "GET") {
        const patch = request.postDataJSON().patch;
        draft = { ...draft, version: Number(draft.version) + 1, slots: { ...draft.slots as Record<string, unknown>, ...patch }, missing: [] };
        if (syncFormDates) for (const key of ["startAt", "endAt"] as const) if (patch[key]) { state.activeFilters[key] = patch[key]; state.slotEvidence[key].precision = "DateTime"; }
      }
      data = draft;
    }
    else if (path.includes("notifications")) data = { unreadCount: 0, items: [], totalCount: 0 };
    await route.fulfill({ json: { status: true, data } });
  });
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: siteLocale === "en" ? "Open MoveVN chat" : "Mở trò chuyện MoveVN", exact: true }).click();
  await page.getByRole("button", { name: siteLocale === "en" ? "Open MoveVN AI assistant" : "Mở trợ lý AI MoveVN", exact: true }).click();
  return { posts, notifyDraft: () => notify?.(), connected: () => Boolean(notify), stateReads: () => stateReads };
}

test("a late pending poll cannot resurrect a turn completed through a burst of socket events", async ({ page }) => {
  const { connected, notifyDraft } = await setup(page);
  await expect.poll(connected).toBe(true);
  const question = "Show me a VF3";
  const answer = { content: "Only matching VF3 cars.", sources: [], actions: [], cards: [] };
  let submitted = false;
  let terminal = false;
  let lists = 0;
  let polls = 0;
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/assistant/conversations?*", async route => {
    lists++;
    await route.fallback();
  });
  await page.route("**/api/assistant/conversations/*/messages*", async route => {
    if (route.request().method() === "POST") {
      submitted = true;
      await route.fulfill({ status: 202, json: { data: { id: requestId, status: "Queued", answer: null } } });
      return;
    }
    // A reconnect can request history before the user has sent the question.
    if (!submitted) return route.fallback();
    const createdAt = new Date().toISOString();
    const rows = [
      { id: "user-1", requestId, createdAt, role: "user", status: terminal ? "Completed" : "Queued", content: question, answer: null },
      ...(terminal ? [{ id: "assistant-1", requestId, createdAt, role: "assistant", status: "Completed", content: answer.content, answer }] : []),
    ];
    await route.fulfill({ json: { data: { items: rows, totalCount: rows.length } } });
  });
  await page.route("**/api/assistant/conversations/*/messages/*", async route => {
    polls++;
    await wait;
    await route.fulfill({ json: { data: { id: requestId, status: "Processing", answer: null } } });
  });
  try {
    await page.getByRole("textbox", { name: "Message the assistant" }).fill(question);
    await page.getByRole("button", { name: "Send message", exact: true }).click();
    await expect.poll(() => polls).toBe(1);
    terminal = true;
    notifyDraft(); notifyDraft(); notifyDraft();
    await expect(page.getByText(answer.content, { exact: true })).toHaveCount(1);
    expect(lists).toBe(1);
    const finished = page.waitForResponse(response => response.url().endsWith("/messages/" + requestId));
    release();
    await finished;
    await expect(page.getByText(answer.content, { exact: true })).toHaveCount(1);
    await expect(page.getByRole("status", { name: "Assistant is replying", exact: true })).toHaveCount(0);
    expect(polls).toBe(1);
    const durations = await page.evaluate(() => performance.getEntriesByName("movevn.assistant.terminal", "measure").map(entry => (entry as PerformanceMeasure).detail));
    expect(durations).toEqual([{ polls: 1 }]);
  } finally { release(); }
});

test("a stalled conversation list does not hold a completed assistant answer", async ({ page }) => {
  const { connected, notifyDraft } = await setup(page);
  await expect.poll(connected).toBe(true);
  let lists = 0;
  let submitted = false;
  let terminal = false;
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  const answer = { content: "Your delivery address is ready for review.", sources: [], actions: [], cards: [] };
  await page.route("**/api/assistant/conversations?*", async route => {
    lists++;
    await blocked;
    await route.fallback();
  });
  await page.route("**/api/assistant/conversations/*/messages*", async route => {
    if (route.request().method() === "POST") {
      submitted = true;
      return route.fulfill({ status: 202, json: { data: { id: requestId, status: "Queued", answer: null } } });
    }
    const createdAt = new Date().toISOString();
    const rows = submitted ? [
      { id: "user-delivery", requestId, createdAt, role: "user", status: terminal ? "Completed" : "Queued", content: "Deliver to 43 Tieu La, Da Nang", answer: null },
      ...(terminal ? [{ id: "assistant-delivery", requestId, createdAt, role: "assistant", status: "Completed", content: answer.content, answer }] : []),
    ] : [];
    return route.fulfill({ json: { data: { items: rows, totalCount: rows.length } } });
  });
  await page.route("**/api/assistant/conversations/*/messages/*", async route => {
    await blocked;
    await route.fulfill({ json: { data: { id: requestId, status: "Processing", answer: null } } });
  });
  try {
    notifyDraft();
    await expect.poll(() => lists).toBe(1);
    await page.getByRole("textbox", { name: "Message the assistant" }).fill("Deliver to 43 Tieu La, Da Nang");
    await page.getByRole("button", { name: "Send message", exact: true }).click();
    await expect.poll(() => submitted).toBe(true);
    terminal = true;
    notifyDraft();
    await expect(page.getByText(answer.content, { exact: true })).toBeVisible({ timeout: 1500 });
    expect(lists).toBe(1);
    await expect(page.getByRole("status", { name: "Assistant is replying", exact: true })).toHaveCount(0);
  } finally { release(); }
});

test("English assistant sends locale, preserves card context and renders allowlisted navigation", async ({ page }, testInfo) => {
  const { posts } = await setup(page);
  await page.getByRole("textbox", { name: "Message the assistant" }).fill("Find an automatic car in HCMC");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByText("Here is a matching car. These are indicative prices.")).toBeVisible();
  await expect(page.getByRole("article", { name: "Car Toyota Vios", exact: true })).toContainText("5 seats · Automatic · Petrol");
  expect(posts.find(p => p.path.endsWith("/messages"))?.body.uiLocale).toBe("en");
  await expect(page.getByRole("link", { name: "View car", exact: true })).toHaveAttribute("href", "/vehicle/12");
  await expect(page.locator('a[href*="../admin"]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("assistant-english.png") });
  await page.getByRole("button", { name: "Ask about this car", exact: true }).click();
  await expect.poll(() => posts.filter(p => p.path.endsWith("/messages")).length).toBe(2);
  expect(posts.filter(p => p.path.endsWith("/messages"))[1].body.context).toEqual({ vehicleId: 12, source: "assistant_card", sourceMessageId: requestId });
});

test("switching languages updates the composer and keeps earlier card labels in their reply language", async ({ page }) => {
  await setup(page);
  await page.getByRole("textbox", { name: "Message the assistant" }).fill("Find a car");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("button", { name: "Quick booking", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Message the assistant" }).fill("Vui lòng trả lời bằng tiếng Việt");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Tin nhắn cho trợ lý" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Trợ lý AI MoveVN", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Quick booking", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Đặt xe nhanh", exact: true })).toBeVisible();
  await expect(page.getByRole("article", { name: "Car Toyota Vios", exact: true })).toContainText("5 seats · Automatic · Petrol");
  await expect(page.getByRole("article", { name: "Xe Toyota Vios", exact: true })).toContainText("5 chỗ · Số tự động · Xăng");
});

test("an uncertain identical question about a different car receives its own request and context", async ({ page }) => {
  await setup(page, true, false, { secondCar: true });
  const attempts: Record<string, unknown>[] = [];
  await page.route("**/api/assistant/conversations/*/messages", async route => {
    if (route.request().method() !== "POST") return route.fallback();
    attempts.push(route.request().postDataJSON());
    if (attempts.length <= 2) return route.abort("failed");
    await route.fulfill({ json: { data: { id: "6632c6f8-f8bb-4714-a9b5-cd1db0e2df9e", status: "Completed", replyLocale: "en", answer: { content: "Please check the selected Mazda 3 details.", replyLocale: "en", cards: [], sources: [], actions: [] } } } });
  });
  await page.getByRole("article", { name: "Car Toyota Vios", exact: true }).getByRole("button", { name: "Ask about this car" }).click();
  await expect(page.getByRole("alert")).toContainText("Receipt has not been confirmed");
  await page.getByRole("article", { name: "Car Mazda 3", exact: true }).getByRole("button", { name: "Ask about this car" }).click();
  await expect.poll(() => attempts.length).toBe(3);
  expect(attempts[1]).toEqual(attempts[0]);
  expect(attempts[0].content).toBe(attempts[2].content);
  expect(attempts[0].clientMessageId).not.toBe(attempts[2].clientMessageId);
  expect(attempts[0].context).toMatchObject({ vehicleId: 12 });
  expect(attempts[2].context).toMatchObject({ vehicleId: 27 });
});

test("an English conversation on the Vietnamese site keeps header and failures in English", async ({ page }) => {
  await setup(page, true, false, { siteLocale: "vi" });
  await expect(page.getByRole("dialog", { name: "MoveVN AI assistant", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message the assistant" })).toBeVisible();
  await page.route("**/api/assistant/conversations/*/messages", async route => {
    if (route.request().method() !== "POST") return route.fallback();
    await route.fulfill({ status: 503, json: { code: "AI_INVALID_KEY", message: "private upstream connection detail" } });
  });
  await page.getByRole("textbox", { name: "Message the assistant" }).fill("What about seven seats?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("The assistant has a connection problem");
  await expect(page.getByRole("alert")).not.toContainText("private upstream");
});

for (const timezoneId of ["Europe/London", "America/New_York"]) test.describe(timezoneId, () => {
  test.use({ timezoneId });
  test("corrected dates survive an old car card and a partial draft in Vietnam time", async ({ page }, testInfo) => {
    const { posts } = await setup(page, true);
    await page.getByRole("button", { name: "Quick booking", exact: true }).click();
    const form = page.getByRole("dialog", { name: "Quick booking", exact: true });
    await expect(form.getByText("Vietnam time — UTC+7", { exact: true })).toBeVisible();
    await expect(form.getByLabel("Pickup date", { exact: true })).toHaveValue("2090-06-21");
    await expect(form.getByLabel("Return date", { exact: true })).toHaveValue("2090-06-23");
    await expect(form.getByLabel("Pickup time", { exact: true })).toHaveValue("");
    await page.screenshot({ path: testInfo.outputPath("assistant-vietnam-time.png") });
    await form.getByLabel("Pickup time", { exact: true }).fill("09:00");
    await form.getByLabel("Return time", { exact: true }).fill("09:00");
    await form.getByRole("button", { name: "Continue", exact: true }).click();
    await expect.poll(() => posts.some(p => p.path.endsWith("/draft"))).toBe(true);
    const patch = posts.find(p => p.path.endsWith("/draft"))?.body.patch as Record<string, unknown>;
    expect(patch.startAt).toBe("2090-06-21T02:00:00.000Z");
    expect(patch.endAt).toBe("2090-06-23T02:00:00.000Z");
  });
});

test("realtime events cannot overwrite dates edited and saved in the booking form", async ({ page }) => {
  const state = await setup(page, true);
  await page.getByRole("button", { name: "Quick booking", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Quick booking", exact: true });
  await form.getByLabel("Pickup date", { exact: true }).fill("2090-06-24");
  await form.getByLabel("Pickup time", { exact: true }).fill("09:30");
  await form.getByLabel("Return date", { exact: true }).fill("2090-06-26");
  await form.getByLabel("Return time", { exact: true }).fill("18:00");
  await form.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(form.getByText("Available promotions", { exact: true })).toBeVisible();
  await expect.poll(state.connected).toBe(true);
  const reads = state.stateReads();
  state.notifyDraft();
  await expect.poll(state.stateReads).toBeGreaterThan(reads);
  await form.getByRole("button", { name: "Back", exact: true }).click();
  await expect(form.getByLabel("Pickup date", { exact: true })).toHaveValue("2090-06-24");
  await expect(form.getByLabel("Return date", { exact: true })).toHaveValue("2090-06-26");
  await expect(form.getByLabel("Pickup time", { exact: true })).toHaveValue("09:30");
});

test("reopening uses customer form dates synchronized by the server", async ({ page }) => {
  await setup(page, true, true);
  await page.getByRole("button", { name: "Quick booking", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Quick booking", exact: true });
  await form.getByLabel("Pickup date", { exact: true }).fill("2090-06-24");
  await form.getByLabel("Pickup time", { exact: true }).fill("09:30");
  await form.getByLabel("Return date", { exact: true }).fill("2090-06-26");
  await form.getByLabel("Return time", { exact: true }).fill("18:00");
  await form.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(form.getByText("Available promotions", { exact: true })).toBeVisible();
  await form.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Quick booking", exact: true }).click();
  await expect(form.getByLabel("Pickup date", { exact: true })).toHaveValue("2090-06-24");
  await expect(form.getByLabel("Return date", { exact: true })).toHaveValue("2090-06-26");
  await expect(form.getByLabel("Pickup time", { exact: true })).toHaveValue("09:30");
});

test("temporary state lookup failure cannot restore old chat suggestions over saved dates", async ({ page }) => {
  const state = await setup(page, true);
  await page.getByRole("button", { name: "Quick booking", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Quick booking", exact: true });
  await form.getByLabel("Pickup date", { exact: true }).fill("2090-06-24");
  await form.getByLabel("Pickup time", { exact: true }).fill("09:30");
  await form.getByLabel("Return date", { exact: true }).fill("2090-06-26");
  await form.getByLabel("Return time", { exact: true }).fill("18:00");
  await form.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(form.getByText("Available promotions", { exact: true })).toBeVisible();
  let failedRead = false;
  await page.route("**/api/assistant/conversations/*/state", async route => { failedRead = true; await route.fulfill({ status: 503, json: { data: null } }); });
  await expect.poll(state.connected).toBe(true);
  state.notifyDraft();
  await expect.poll(() => failedRead).toBe(true);
  await form.getByRole("button", { name: "Back", exact: true }).click();
  await expect(form.getByLabel("Pickup date", { exact: true })).toHaveValue("2090-06-24");
  await expect(form.getByLabel("Pickup time", { exact: true })).toHaveValue("09:30");
});
