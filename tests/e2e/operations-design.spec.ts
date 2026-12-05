import { test, expect, type Page } from "@playwright/test";

const time = "2026-10-24T03:00:00Z";
const item = { id: 77, coefficient: 1, suggestedMinPrice: 400000, suggestedMaxPrice: 700000, name: "Toyota", code: "REGION-77", brandName: "Toyota", modelName: "Vios", brandId: 77, modelId: 77, variantName: "G", vehicleType: "Car", isActive: true, province: "Đà Nẵng", district: "Hải Châu", pricingRegionCode: "DN", pricingRegionId: 77, basePrice: 500000, minPrice: 400000, maxPrice: 700000, year: 2026, seatCount: 5, seats: 5, transmission: "Automatic", fuelType: "Petrol", variants: [], features: [], requiredLicenseClassCode: "B", engineCapacity: 150, engineCc: 150, description: "Nội dung kiểm thử giao diện", createdAt: time, updatedAt: time };
const person = { userId: 77, fullName: "Nguyễn Thị Minh Anh", email: "ui-test@example.invalid", phone: "0900000077", roles: ["Customer", "Owner"], status: "Active", isOnline: false, isEmailVerified: true, createdAt: time, updatedAt: time, totalBookingCount: 2, bookingCountAsCustomer: 1, bookingCountAsOwner: 1, ratingCountReceived: 1, ratingCountWritten: 1, averageRatingReceived: 4.5, verificationHistory: [], customerProfile: { nationalIdVerified: true, driverLicenseVerified: true }, ownerProfile: { tier: "Standard", totalTrips: 1, isVerified: true, commissionRate: .15 } };
const verification = { id: 77, userId: 77, userFullName: person.fullName, userEmail: person.email, type: "DriverLicense", status: "Pending", requestedVehicleType: "Car", licenseClass: "B", confidence: .96, createdAt: time, externalResultJson: JSON.stringify({ valid: true, flags: [], extracted: { fullName: person.fullName, licenseClass: "B", driverLicenseNumber: "TEST00077" } }) };
const vehicle = { ...item, ownerId: 77, ownerName: person.fullName, licensePlate: "43A-000.77", pricePerDay: 500000, depositPercent: 30, pricingMode: "Fixed", fixedPricePerDay: 500000, securityRequiresDeposit: true, securityDepositAmount: 1000000, status: "Pending", address: "Hải Châu, Đà Nẵng", images: [], documents: [], features: [], surchargePolicies: [], busyPeriods: [], verificationLogs: [] };
const overview = { totalVehicles: 1, pendingListings: 1, approvedListings: 0, rejectedListings: 0, pendingDocuments: 1, verifiedDocuments: 0, manualReviewDocuments: 0, needMoreInfoDocuments: 0, rejectedDocuments: 0, failedDocuments: 0, overrideCandidates: 0, listingStatusChart: [], documentStatusChart: [], vehicleTypeChart: [] };

async function setup(page: Page, role: "Admin" | "Staff", dark: boolean) {
  const errors: string[] = [], writes: { path: string; body: unknown }[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(({ role, dark }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "isolated-operations-ui-test", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 3, fullName: "Nhân sự kiểm thử", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role); localStorage.setItem("theme", dark ? "dark" : "light");
  }, { role, dark });
  await page.routeWebSocket(/\/hubs\//, socket => socket.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) { const message = JSON.parse(part); if (message.protocol) socket.send("{}\x1e"); else if (message.invocationId) socket.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e"); }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  await page.route("**/api/**", async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    const paged = (items: unknown[]) => ({ items, totalCount: items.length, page: 1, pageSize: 10, totalPages: 1 });
    let data: unknown = [];
    if (!["GET", "OPTIONS"].includes(req.method())) { writes.push({ path, body: req.postDataJSON() }); data = { ...item, ...req.postDataJSON() }; }
    else if (path.includes("notifications")) data = { items: [], unreadCount: 0, totalCount: 0 };
    else if (path.includes("wallet")) data = { balance: 0 };
    else if (/\/(driver-license|national-id)-verifications\/77$/.test(path)) data = verification;
    else if (/\/(driver-license|national-id)-verifications$/.test(path)) data = paged([verification]);
    else if (/\/users\/77$/.test(path)) data = person;
    else if (/\/users\/77\/ratings$/.test(path)) data = { userId: 77, userFullName: person.fullName, totalReceived: 0, totalWritten: 0, receivedAsOwner: [], receivedAsCustomer: [], writtenAsOwner: [], writtenAsCustomer: [] };
    else if (/\/users\/77\/bookings$/.test(path)) data = { ...paged([]), userId: 77, userFullName: person.fullName, summary: { total: 0, asCustomer: 0, asOwner: 0, completed: 0, cancelled: 0, totalAmount: 0 } };
    else if (/\/users$/.test(path)) data = paged([person]);
    else if (path.includes("vehicles") && path.endsWith("overview")) data = overview;
    else if (/\/(vehicles|vehicle-documents|vehicle-listings)\/77$/.test(path)) data = vehicle;
    else if (/\/vehicles$/.test(path)) data = paged([vehicle]);
    else if (path.includes("/catalog/")) data = [item];
    else if (path === "/api/promotions") data = { ...paged([]), total: 0 };
    else if (path === "/api/admin/banners" || path === "/api/admin/cms-pages") data = paged([]);
    else if (/\/admin\/(vehicle-brands|vehicle-models|car-variants|motorbike-variants|vehicle-model-variants|driver-license-classes|vehicle-features|pricing-regions|pricing-rules|vehicle-model-pricings|areas)$/.test(path)) data = paged([item]);
    await route.fulfill({ json: { status: true, message: "OK", data } });
  });
  return { errors, writes };
}

async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

for (const role of ["Admin", "Staff"] as const) test(`${role}: grouped sidebar preserves deep links, keyboard disclosure and mobile navigation`, async ({ page }, info) => {
  const { errors, writes } = await setup(page, role, info.project.name.includes("dark"));
  const root = `/${role.toLowerCase()}`;
  await page.goto(`${root}/users/77`);
  const mobile = page.viewportSize()!.width < 768;
  if (mobile) await page.getByRole("button", { name: "Mở menu", exact: true }).click();
  let nav = page.locator("aside:visible .ops-navigation");
  await expect(nav.getByRole("region", { name: "Vận hành & hỗ trợ", exact: true })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Người dùng", exact: true }).locator("..")).toHaveAttribute("data-active", "true");
  await expect(nav.getByRole("link", { name: "Hệ thống", exact: true })).toHaveCount(role === "Admin" ? 1 : 0);
  await expect(nav.getByRole("link", { name: "Marketing", exact: true })).toHaveCount(role === "Admin" ? 1 : 0);
  const reports = nav.getByRole("button", { name: "Mở mục Báo cáo thống kê", exact: true });
  await reports.focus(); await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${root}/users/77$`));
  await expect(nav.getByRole("link", { name: "Xuất & lưu báo cáo", exact: true })).toHaveAttribute("href", `${root}/reports/exports`);
  await page.keyboard.press("Space");
  await expect(nav.getByRole("link", { name: "Xuất & lưu báo cáo", exact: true })).toBeHidden();
  await nav.getByRole("button", { name: role === "Admin" ? "Mở mục Giám sát kiểm duyệt" : "Mở mục Kiểm duyệt", exact: true }).click();
  await page.screenshot({ path: info.outputPath("sidebar.png") });
  await nav.getByRole("link", { name: role === "Admin" ? "Xác minh GPLX" : "Duyệt GPLX", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${root}/driver-license-verifications$`));
  if (mobile) {
    await expect(page.getByRole("dialog", { name: "Điều hướng", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Mở menu", exact: true }).click();
  } else {
    await page.getByRole("button", { name: "Thu gọn thanh điều hướng", exact: true }).click();
    nav = page.locator("aside:visible .ops-navigation");
    await expect(nav).toHaveClass(/ops-navigation--collapsed/);
    await expect(nav.getByRole("button")).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Quản lý booking", exact: true })).toHaveAttribute("title", "Quản lý booking");
    await page.screenshot({ path: info.outputPath("sidebar-collapsed.png") });
    await page.getByRole("button", { name: "Mở rộng thanh điều hướng", exact: true }).click();
  }
  await expect(page.locator('aside:visible .ops-nav-children a[aria-current="page"]')).toHaveCount(1);
  await fits(page);
  expect(errors).toEqual([]); expect(writes).toEqual([]);
});

const catalogs = [
  ["vehicle-brands", "Hãng xe", "Thêm hãng xe"],
  ["vehicle-models", "Dòng xe", "Thêm dòng xe"],
  ["car-variants", "Phiên bản ô tô", "Thêm phiên bản"],
  ["motorbike-variants", "Phiên bản xe máy", "Thêm phiên bản"],
  ["driver-license-classes", "Giấy phép lái xe (GPLX)", "Thêm GPLX"],
  ["vehicle-features", "Tính năng xe", "Thêm tính năng"],
  ["areas", "Khu vực", "Thêm khu vực"],
  ["pricing-regions", "Vùng giá", "Thêm vùng giá"],
  ["pricing-rules", "Quy tắc giá động", "Thêm rule"],
  ["vehicle-model-pricings", "Khung giá dòng xe", "Thêm khung giá"],
] as const;

for (const [path, heading, create] of catalogs) test(`catalog ${path}: populated list, separate filters and accessible editor`, async ({ page }, info) => {
  const { errors, writes } = await setup(page, "Admin", info.project.name.includes("dark"));
  await page.goto(`/admin/${path}`);
  await expect(page.locator(".ops-hero h1")).toHaveText(heading);
  await expect(page.locator(".ops-filter-panel")).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await fits(page);
  await page.screenshot({ path: info.outputPath("list.png"), fullPage: true });
  const trigger = page.getByRole("button", { name: create, exact: true }); await trigger.click();
  const dialog = page.getByRole("dialog"); await expect(dialog).toBeVisible();
  const unlabeled = await dialog.locator('input:not([type=hidden]):not([type=checkbox]), textarea, select, button[aria-haspopup="listbox"]').evaluateAll(elements => elements.filter(element => !(element as HTMLInputElement).labels?.length && !element.getAttribute("aria-label") && !element.getAttribute("aria-labelledby") && !element.getAttribute("title")).map(element => element.outerHTML.slice(0, 150)));
  expect(unlabeled).toEqual([]);
  await page.keyboard.press("Shift+Tab"); expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.screenshot({ path: info.outputPath("editor.png") });
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  expect(errors).toEqual([]); expect(writes).toEqual([]);
});

test("brand editor keeps field label focus, dropdown keyboard selection and original save contract", async ({ page }, info) => {
  const { errors, writes } = await setup(page, "Admin", info.project.name.includes("dark")); await page.goto("/admin/vehicle-brands");
  await page.getByRole("button", { name: "Thêm hãng xe", exact: true }).click(); const dialog = page.getByRole("dialog");
  await dialog.getByText("Tên hãng xe", { exact: true }).click(); await expect(dialog.getByLabel("Tên hãng xe", { exact: true })).toBeFocused();
  await dialog.getByLabel("Tên hãng xe", { exact: true }).fill("Yamaha");
  await dialog.getByLabel("Loại xe", { exact: true }).focus(); await page.keyboard.press("ArrowDown"); await page.keyboard.press("End"); await page.keyboard.press("Enter");
  await expect(dialog.getByLabel("Loại xe", { exact: true })).toContainText("Xe máy");
  await dialog.getByRole("button", { name: "Thêm mới", exact: true }).click(); await expect(dialog).toHaveCount(0);
  expect(writes).toEqual([{ path: "/api/admin/vehicle-brands", body: { name: "Yamaha", vehicleType: "Motorbike" } }]); expect(errors).toEqual([]);
});

for (const role of ["Admin", "Staff"] as const) {
  for (const kind of ["driver-license", "national-id"] as const) {
    test(`${role}: OCR uploads ${kind} without account name`, async ({ page }, info) => {
      const { errors } = await setup(page, role, info.project.name.includes("dark"));
      await page.addInitScript(() => localStorage.setItem("movevn-lang", "vi"));
      const root = role.toLowerCase();
      const endpoint = `/api/${root}/${kind}-verifications/test-ocr-upload`;
      await page.route(`**${endpoint}`, route => route.fulfill({ json: { status: true, data: {
        valid: true, recommendation: "Pass", flags: [], ocrConfidence: .98, confidence: .98,
        extracted: { fullName: person.fullName, driverLicenseNumber: "TEST00077", licenseClass: "B" },
        rawResponse: JSON.stringify({ extracted: { fullName: person.fullName, nationalIdNumber: "TEST00077" } }),
      } } }));
      await page.goto(`/${root}/${kind}-verifications`);
      await page.getByRole("button", { name: "Kiểm tra OCR", exact: true }).click();
      await expect(page.getByPlaceholder("Nhập họ tên để kiểm tra khớp tên...")).toHaveCount(0);
      await page.locator('input[type="file"]').setInputFiles({
        name: "document.png", mimeType: "image/png",
        buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64"),
      });
      const uploaded = page.waitForRequest(request => request.url().endsWith(endpoint) && request.method() === "POST");
      await page.getByRole("button", { name: "Chạy OCR", exact: true }).click();
      const body = (await uploaded).postDataBuffer()!.toString("utf8");
      expect(body).toContain('name="image"');
      expect(body).not.toContain('name="fullName"');
      expect(body).not.toContain('name="full_name"');
      await expect(page.getByText(person.fullName, { exact: true }).last()).toBeVisible();
      await expect(page.getByText("Khớp tên", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Điểm tên", { exact: true })).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
  test(`${role}: user detail and verification record dialogs`, async ({ page }, info) => {
    const { errors, writes } = await setup(page, role, info.project.name.includes("dark")); const root = role.toLowerCase();
    await page.goto(`/${root}/users/77`); await expect(page.locator(".ops-hero h1")).toHaveText("Chi tiết người dùng");
    await expect(page.getByRole("heading", { name: person.fullName, exact: true })).toBeVisible(); await fits(page); await page.screenshot({ path: info.outputPath("user-detail.png"), fullPage: true });
    const deleteTrigger = page.getByRole("button", { name: "Xóa", exact: true }); await deleteTrigger.click();
    const confirmation = page.getByRole("dialog", { name: "Xác nhận xóa mềm", exact: true }); await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole("button", { name: "Xóa", exact: true })).toHaveCSS("background-image", "none");
    await expect(confirmation).toContainText("dữ liệu vẫn được giữ");
    await page.keyboard.press("Escape"); await expect(confirmation).toHaveCount(0); await expect(deleteTrigger).toBeFocused();
    for (const kind of ["driver-license", "national-id"]) {
      await page.goto(`/${root}/${kind}-verifications`); await expect(page.locator("tbody tr").first()).toBeVisible();
      await page.locator("tbody tr").first().getByRole("button").first().click();
      const dialog = page.getByRole("dialog", { name: kind === "driver-license" ? "Hồ sơ GPLX" : "Hồ sơ CCCD", exact: true });
      await expect(dialog).toBeVisible(); await fits(page); await page.screenshot({ path: info.outputPath(`${kind}-record.png`) });
      await page.keyboard.press("Shift+Tab"); expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
    }
    expect(errors).toEqual([]); expect(writes).toEqual([]);
  });
  test(`${role}: vehicle details retain groups, empty evidence and review actions`, async ({ page }, info) => {
    const { errors, writes } = await setup(page, role, info.project.name.includes("dark"));
    await page.goto(`/${role.toLowerCase()}/vehicles/77`); await expect(page.locator(".ops-hero h1")).toContainText("Toyota Vios");
    await expect(page.getByRole("heading", { name: "Thông tin xe", exact: true })).toBeVisible(); await fits(page); await page.screenshot({ path: info.outputPath("vehicle-detail.png"), fullPage: true });
    expect(errors).toEqual([]); expect(writes).toEqual([]);
  });
}

for (const [path, create] of [["banners", "Thêm banner"], ["promotions", "Thêm khuyến mãi"]]) test(`${path}: empty state, filters and complete creation dialog`, async ({ page }, info) => {
  const { errors, writes } = await setup(page, "Admin", info.project.name.includes("dark")); await page.goto(`/admin/${path}`);
  await expect(page.locator(".ops-hero h1")).toBeVisible(); await expect(page.locator(".ops-filter-panel")).toBeVisible(); await fits(page);
  await page.getByRole("button", { name: create, exact: true }).click(); const dialog = page.getByRole("dialog"); await expect(dialog).toBeVisible(); await fits(page);
  await page.screenshot({ path: info.outputPath("content-editor.png") });
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); expect(errors).toEqual([]); expect(writes).toEqual([]);
});

test("CMS list and page editor keep labeled fields and fit narrow screens", async ({ page }, info) => {
  const { errors, writes } = await setup(page, "Admin", info.project.name.includes("dark"));
  await page.goto("/admin/cms-pages"); await expect(page.locator(".ops-hero h1")).toHaveText("Trang CMS"); await fits(page);
  await page.getByRole("button", { name: "Tạo trang", exact: true }).click(); await expect(page.locator(".ops-hero h1")).toHaveText("Tạo trang nội dung");
  const heroBox = await page.locator(".ops-hero").boundingBox(), formBox = await page.locator(".ops-workspace > div > .ops-card").boundingBox();
  expect(formBox!.y - heroBox!.y - heroBox!.height).toBeGreaterThanOrEqual(20);
  await fits(page); await page.getByLabel("Tiêu đề", { exact: false }).first().fill("Chính sách kiểm thử"); await page.screenshot({ path: info.outputPath("cms-editor.png"), fullPage: true });
  expect(errors).toEqual([]); expect(writes).toEqual([]);
});

test("vehicle document and history dialogs close by keyboard and return focus", async ({ page }, info) => {
  const { errors, writes } = await setup(page, "Admin", info.project.name.includes("dark"));
  const doc = { id: 4, docType: "Registration", fileUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='640' height='400'%3E%3Crect width='640' height='400' fill='%23faf5ff'/%3E%3Ctext x='40' y='100' font-size='30'%3ERegistration UI fixture%3C/text%3E%3C/svg%3E", verified: false, isCurrent: true, verificationStatus: "Pending", ocrLicensePlate: "43A-000.77", ocrBrand: "Toyota", ocrModel: "Vios", ocrConfidence: .96, createdAt: time };
  await page.route("**/api/admin/vehicles/77", route => route.fulfill({ json: { status: true, data: { ...vehicle, documents: [doc] } } }));
  await page.goto("/admin/vehicle-documents/77"); await expect(page.locator(".ops-hero h1")).toBeVisible();
  for (const [button, title] of [["Xem cavet", "Xem cavet"], ["Log (0)", "Lịch sử hồ sơ xe"]]) {
    const trigger = page.getByRole("button", { name: button, exact: true }); await trigger.click();
    const dialog = page.getByRole("dialog", { name: title, exact: true }); await expect(dialog).toBeVisible(); await fits(page); await page.screenshot({ path: info.outputPath(title === "Xem cavet" ? "cavet.png" : "history.png") });
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
  }
  expect(errors).toEqual([]); expect(writes).toEqual([]);
});
