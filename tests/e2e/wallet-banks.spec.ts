import { test, expect, type Page } from "@playwright/test";
import { findVietnamBank, VIETNAM_BANKS } from "../../src/features/owner/data/banks";

test("bank identities prefer BIN and support legacy names without guessing unknown banks", () => {
  expect(VIETNAM_BANKS).toHaveLength(31);
  expect(new Set(VIETNAM_BANKS.map((bank) => bank.bin)).size).toBe(31);
  expect(VIETNAM_BANKS.every((bank) => bank.shortName && bank.logo.startsWith("https://cdn.vietqr.io/"))).toBe(true);
  expect(findVietnamBank("970422", "Vietcombank")?.code).toBe("MB");
  expect(findVietnamBank(undefined, "MBBank")?.bin).toBe("970422");
  expect(findVietnamBank(undefined, "Ngân hàng TMCP Ngoại thương Việt Nam")?.code).toBe("VCB");
  expect(findVietnamBank("999999", "Vietcombank")).toBeUndefined();
  expect(findVietnamBank(undefined, "Unknown bank")).toBeUndefined();
  expect(findVietnamBank("970403")?.logo).toContain("SACOMBANK.png");
  expect(findVietnamBank("970449")?.logo).toContain("LPBANK.png");
  expect(findVietnamBank("970400")?.logo).toContain("SGICB.png");
});

async function setup(page: Page, options: {
  failedLogos?: boolean;
  unknownBank?: boolean;
  entry?: string;
  role?: "Customer" | "Owner";
  initialBankBin?: string;
  initialBankName?: string;
} = {}) {
  const writes: { path: string; data: Record<string, unknown> | null }[] = [];
  const initialBank = findVietnamBank(options.initialBankBin);
  const bank = {
    bankName: options.unknownBank ? "Legacy unknown bank" : options.initialBankName ?? initialBank?.name ?? "Vietcombank",
    bankBin: options.unknownBank ? "999999" : initialBank?.bin ?? "970436",
    bankAccountNumber: "0012345678",
    bankAccountHolderName: "NGUYEN VAN A",
  };
  const application = {
    id: 1, status: "WaitingBankInfo", nationalIdVerified: true, bankInfoCompleted: true,
    isOwner: false, nextStep: "BankInfo", createdAt: "2026-11-01T00:00:00Z", ...bank,
  };
  await page.addInitScript((role) => {
    localStorage.setItem("movevn-lang", "vi");
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "wallet-ui-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 8, fullName: "Wallet Test", email: "wallet@example.invalid", roles: role === "Owner" ? ["Customer", "Owner"] : ["Customer"], status: "Active", isEmailVerified: true, isMock: true },
    }));
  }, options.role ?? "Owner");
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:5286" && !url.pathname.startsWith("/api/")) return route.continue();
    return route.abort();
  });
  await page.route("https://cdn.vietqr.io/**", (route) => {
    if (options.failedLogos) return route.abort();
    if (process.env.WALLET_LIVE_LOGOS === "1") return route.continue();
    return route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="white"/><text x="60" y="26" font-family="sans-serif" font-size="20" text-anchor="middle" fill="#047857">BANK</text></svg>',
    });
  });
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() !== "GET") writes.push({ path, data: route.request().postDataJSON() });
    let data: unknown = [];
    if (path === "/api/wallets/my-wallet") data = { id: 17, userId: 8, balance: 500000, totalEarned: 700000, totalSpent: 200000 };
    else if (path === "/api/wallets/my-transactions" || path === "/api/withdrawals/my") data = { items: [], totalCount: 0, page: 1, pageSize: 20 };
    else if (path === "/api/withdrawals/bank-account") data = bank;
    else if (path === "/api/withdrawals/bank-account/verify") {
      const { bankName, bankBin, bankAccountNumber, bankAccountHolderName } = route.request().postDataJSON();
      Object.assign(bank, { bankName, bankBin, bankAccountNumber, bankAccountHolderName });
      data = null;
    }
    else if (path === "/api/owner-applications/me") data = application;
    else if (path === "/api/owner-applications/me/bank") {
      Object.assign(application, route.request().postDataJSON());
      data = application;
    }
    else if (path.includes("notifications")) data = { items: [], totalCount: 0, unreadCount: 0 };
    else if (path.includes("config")) data = { items: [] };
    await route.fulfill({ json: { status: true, data } });
  });
  const entry = options.entry ?? "/account/wallet";
  await page.goto(entry);
  await expect(page.getByRole("heading", { name: entry.endsWith("/bank") ? "Thông tin ngân hàng" : "Ví của tôi", exact: true })).toBeVisible();
  return { writes, bank };
}

async function openBankModal(page: Page) {
  await page.getByRole("button", { name: "Cập nhật ngân hàng", exact: true }).click();
  return page.getByRole("dialog", { name: "Cập nhật tài khoản nhận tiền" });
}

test("searches without accents or by BIN and keeps the existing OTP payload", async ({ page }) => {
  const { writes, bank } = await setup(page);
  await expect(page.locator('img[src="https://cdn.vietqr.io/img/VCB.png"]').first()).toBeVisible();
  const dialog = await openBankModal(page);
  const input = dialog.getByRole("combobox", { name: "Tên ngân hàng", exact: true });
  await expect(input).toHaveValue("Vietcombank");
  await input.fill("quan doi");
  await expect(dialog.getByRole("option")).toHaveCount(1);
  await dialog.getByRole("option").click();
  await expect(input).toHaveValue("MB Bank");
  await expect(dialog.getByPlaceholder("VD: 970422")).toHaveValue("970422");
  await input.fill("970403");
  await expect(dialog.getByRole("option")).toHaveCount(1);
  await dialog.getByRole("option").click();
  await expect(input).toHaveValue("Sacombank");
  await expect(dialog.locator('img[src="https://cdn.vietqr.io/img/SACOMBANK.png"]')).toBeVisible();
  await dialog.getByRole("button", { name: "Gửi mã OTP xác thực" }).click();
  await expect(input).toBeDisabled();
  await dialog.getByPlaceholder("Nhập mã OTP 6 số").fill("123456");
  await dialog.getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect(dialog).not.toBeVisible();
  expect(writes).toEqual([
    { path: "/api/withdrawals/bank-account/request-otp", data: null },
    { path: "/api/withdrawals/bank-account/verify", data: {
      otp: "123456", bankName: "Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)",
      bankBin: "970403", bankAccountNumber: bank.bankAccountNumber, bankAccountHolderName: bank.bankAccountHolderName,
    } },
  ]);
});

test("wallet bank name, read-only BIN and saved payload use the same bank identity", async ({ page }) => {
  const { writes, bank } = await setup(page, { initialBankBin: "970422", initialBankName: "Vietcombank" });
  const mb = findVietnamBank("970422")!;
  await expect(page.getByText(mb.shortName, { exact: true })).toBeVisible();

  const dialog = await openBankModal(page);
  const input = dialog.getByRole("combobox");
  const bin = dialog.getByRole("textbox", { name: "Mã BIN ngân hàng", exact: true });
  await expect(input).toHaveValue("MB Bank");
  await expect(bin).toHaveValue(mb.bin);
  await expect(bin).toHaveJSProperty("readOnly", true);

  await input.fill("lpbank");
  await input.press("Enter");
  const lp = findVietnamBank("970449")!;
  await expect(input).toHaveValue(lp.shortName);
  await expect(bin).toHaveValue(lp.bin);
  await expect(dialog.locator(`img[src="${lp.logo}"]`)).toBeVisible();
  await dialog.getByRole("button", { name: "Gửi mã OTP xác thực" }).click();
  await dialog.getByPlaceholder("Nhập mã OTP 6 số").fill("123456");
  await dialog.getByRole("button", { name: "Xác nhận lưu" }).click();
  await expect(dialog).not.toBeVisible();
  expect(writes).toEqual([
    { path: "/api/withdrawals/bank-account/request-otp", data: null },
    { path: "/api/withdrawals/bank-account/verify", data: {
      otp: "123456", bankName: lp.name, bankBin: lp.bin,
      bankAccountNumber: bank.bankAccountNumber, bankAccountHolderName: bank.bankAccountHolderName,
    } },
  ]);
  await page.reload();
  await expect(page.getByText(lp.shortName, { exact: true })).toBeVisible();
  await expect(page.locator(`img[src="${lp.logo}"]`).first()).toBeVisible();
});

test("receiving account normalizes a legacy name to its saved BIN before OTP verification", async ({ page }) => {
  const { writes, bank } = await setup(page, {
    entry: "/account/bank", initialBankBin: "970422", initialBankName: "Vietcombank",
  });
  await expect(page.getByRole("combobox")).toHaveValue("MB Bank");
  await page.getByRole("button", { name: "Gửi mã OTP", exact: true }).click();
  await page.getByPlaceholder("Nhập mã OTP từ email").fill("123456");
  await page.getByRole("button", { name: "Lưu thông tin ngân hàng", exact: true }).click();
  await expect(page.getByText("Cập nhật thông tin ngân hàng thành công.", { exact: true })).toBeVisible();
  expect(writes).toEqual([
    { path: "/api/withdrawals/bank-account/request-otp", data: null },
    { path: "/api/withdrawals/bank-account/verify", data: {
      otp: "123456", bankName: findVietnamBank("970422")!.name, bankBin: "970422",
      bankAccountNumber: bank.bankAccountNumber, bankAccountHolderName: bank.bankAccountHolderName,
    } },
  ]);
});

test("supports keyboard selection, empty results, Escape and clicking outside", async ({ page }) => {
  const { writes } = await setup(page);
  const dialog = await openBankModal(page);
  const input = dialog.getByRole("combobox");
  await input.fill("no-such-bank");
  await expect(dialog.getByRole("status")).toHaveText("Không tìm thấy ngân hàng phù hợp");
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-expanded", "true");
  await input.fill("lpbank");
  await input.press("Enter");
  await expect(input).toHaveValue("LPBank");
  await expect(input).toHaveAttribute("aria-expanded", "false");
  await input.press("ArrowDown");
  await expect(dialog.getByRole("option")).toHaveCount(31);
  await input.press("Escape");
  await expect(input).toHaveValue("LPBank");
  await input.click();
  await dialog.getByRole("heading", { name: "Cập nhật tài khoản nhận tiền" }).click();
  await expect(dialog.getByRole("listbox")).not.toBeVisible();
  expect(writes).toEqual([]);
});

test("failed logos and unknown legacy banks keep the account usable", async ({ page }) => {
  const { writes } = await setup(page, { failedLogos: true, unknownBank: true });
  await expect(page.getByText("Legacy unknown bank", { exact: true })).toBeVisible();
  const dialog = await openBankModal(page);
  const input = dialog.getByRole("combobox");
  await expect(input).toHaveValue("Legacy unknown bank");
  await expect(dialog.getByRole("button", { name: "Gửi mã OTP xác thực" })).toBeDisabled();
  await input.fill("techcombank");
  await dialog.getByRole("option").click();
  await expect(input).toHaveValue("Techcombank");
  await expect(dialog.locator('img[src="https://cdn.vietqr.io/img/TCB.png"]')).toHaveCount(0);
  await expect(dialog.locator("svg.lucide-building-2").last()).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Gửi mã OTP xác thực" })).toBeEnabled();
  expect(writes).toEqual([]);
});

test("bank logos appear in withdrawal confirmation without submitting a withdrawal", async ({ page }) => {
  const { writes } = await setup(page);
  await page.getByRole("button", { name: "Rút tiền", exact: true }).click();
  const destination = page.locator("div").filter({ has: page.getByText("Rút về tài khoản nhận tiền:", { exact: true }) });
  await expect(destination.locator('img[src="https://cdn.vietqr.io/img/VCB.png"]').last()).toBeVisible();
  expect(writes).toEqual([]);
});

test("the bank picker fits narrow web screens and dark mode", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const dialog = await openBankModal(page);
  await dialog.getByRole("combobox").click();
  const list = dialog.getByRole("listbox");
  await expect(list).toBeVisible();
  const bounds = await dialog.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844);
  const logosLoaded = await page.evaluate(async (logos) => Promise.all(logos.map(async (logo) => {
    const image = new Image();
    image.src = logo;
    try { await image.decode(); return image.naturalWidth > 0; }
    catch { return false; }
  })), VIETNAM_BANKS.map((bank) => bank.logo));
  expect(logosLoaded.every(Boolean)).toBe(true);
  await page.screenshot({ path: "test-results/wallet-bank-picker-dark.png", fullPage: true });
});

for (const entry of ["/account/bank", "/become-owner/bank"]) {
  test(`receiving account shows the saved Sacombank logo and searchable bank logos at ${entry}`, async ({ page }) => {
    const { writes, bank } = await setup(page, { entry, role: "Customer", initialBankBin: "970403" });
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const input = page.getByRole("combobox", { name: "Ngân hàng thụ hưởng", exact: true });
    await expect(input).toHaveValue("Sacombank");
    const panel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Tài khoản nhận tiền", exact: true }) });
    const savedLogo = panel.locator('img[src="https://cdn.vietqr.io/img/SACOMBANK.png"]');
    await expect(savedLogo).toBeVisible();
    await expect.poll(() => savedLogo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    if (entry === "/account/bank") await panel.screenshot({ path: "test-results/account-bank-sacombank.png" });

    await input.click();
    await expect(page.getByRole("option")).toHaveCount(31);
    const sacombank = page.getByRole("option", { name: /Sacombank/ });
    await expect(sacombank.locator('img[src="https://cdn.vietqr.io/img/SACOMBANK.png"]')).toBeVisible();
    if (entry === "/account/bank") {
      await page.getByRole("listbox").locator("img").evaluateAll(async (images) => {
        await Promise.all(images.filter((image) => {
          const bounds = image.getBoundingClientRect();
          return bounds.bottom > 0 && bounds.top < window.innerHeight;
        }).map((image) => (image as HTMLImageElement).decode()));
      });
      await page.screenshot({ path: "test-results/account-bank-list.png", fullPage: true });
    }
    await input.fill("quan doi");
    await input.press("Enter");
    await expect(input).toHaveValue("MB Bank");
    expect(writes).toEqual([]);

    if (entry === "/account/bank") {
      await page.getByRole("button", { name: "Lưu thông tin ngân hàng", exact: true }).click();
      await expect(page.getByText("Cập nhật thông tin ngân hàng thành công.", { exact: true })).toBeVisible();
      expect(writes).toEqual([{ path: "/api/owner-applications/me/bank", data: {
        bankName: findVietnamBank("970422")!.name,
        bankAccountNumber: bank.bankAccountNumber,
        bankAccountHolderName: bank.bankAccountHolderName,
      } }]);
      await page.reload();
      await expect(input).toHaveValue("MB Bank");
      await expect(page.locator('img[src="https://cdn.vietqr.io/img/MB.png"]')).toBeVisible();
    }
  });
}

test("receiving account preserves the owner OTP flow and selected bank BIN", async ({ page }) => {
  const { writes, bank } = await setup(page, { entry: "/account/bank", initialBankBin: "970403" });
  const input = page.getByRole("combobox", { name: "Ngân hàng thụ hưởng", exact: true });
  await expect(input).toHaveValue("Sacombank");
  await input.fill("lpbank");
  await input.press("Enter");
  await expect(input).toHaveValue("LPBank");
  await page.getByRole("button", { name: "Gửi mã OTP", exact: true }).click();
  await page.getByPlaceholder("Nhập mã OTP từ email").fill("123456");
  await page.getByRole("button", { name: "Lưu thông tin ngân hàng", exact: true }).click();
  await expect(page.getByText("Cập nhật thông tin ngân hàng thành công.", { exact: true })).toBeVisible();
  expect(writes).toEqual([
    { path: "/api/withdrawals/bank-account/request-otp", data: null },
    { path: "/api/withdrawals/bank-account/verify", data: {
      otp: "123456", bankName: findVietnamBank("970449")!.name, bankBin: "970449",
      bankAccountNumber: bank.bankAccountNumber, bankAccountHolderName: bank.bankAccountHolderName,
    } },
  ]);
});
