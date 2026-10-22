import { test, expect, type Page } from "@playwright/test";

type Profile = Record<string, unknown>;

const PROFILE_ID = 38;

function ownerProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    userId: PROFILE_ID,
    fullName: "Trần Minh Khôi",
    avatarUrl: null,
    isOnline: true,
    lastSeenAt: "2026-10-20T00:00:00Z",
    createdAt: "2024-03-15T00:00:00Z",
    isOwner: true,
    isVerified: true,
    averageRating: 4.8,
    completedTripsAsOwner: 12,
    completedTripsAsCustomer: 0,
    totalReviewsReceived: 34,
    totalVehicles: 2,
    vehicles: [
      { id: 1, brandName: "Toyota", modelName: "Vios", variantName: "1.5G", vehicleType: "Car", year: 2021, pricePerDay: 650000, primaryImage: null, address: "Đà Nẵng" },
      { id: 2, brandName: "Honda", modelName: "City", variantName: null, vehicleType: "Car", year: 2022, pricePerDay: 600000, primaryImage: null, address: "Hà Nội" },
    ],
    reviews: [
      { id: 10, reviewerId: 200, reviewerName: "Nguyễn Văn A", reviewerAvatar: null, rating: 5, comment: "Xe sạch, chủ thân thiện", createdAt: "2026-10-19T00:00:00Z" },
    ],
    ...overrides,
  };
}

function customerProfile(overrides: Partial<Profile> = {}): Profile {
  return ownerProfile({
    userId: PROFILE_ID,
    fullName: "Lê Thị Hồng",
    isOwner: false,
    isVerified: false,
    averageRating: null,
    completedTripsAsOwner: 0,
    completedTripsAsCustomer: 5,
    totalReviewsReceived: 0,
    totalVehicles: 0,
    vehicles: [],
    reviews: [],
    ...overrides,
  });
}

type ProfileOutcome = { status?: number; body?: unknown } | { profile: Profile };

async function mockApi(page: Page, resolve: (pathname: string) => ProfileOutcome | null) {
  const requested: string[] = [];
  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    requested.push(pathname);
    const outcome = resolve(pathname);
    if (!outcome) {
      await route.fulfill({ json: { status: true, data: [] } });
      return;
    }
    if ("profile" in outcome) {
      await route.fulfill({ json: { status: true, data: outcome.profile } });
      return;
    }
    await route.fulfill({ status: outcome.status ?? 200, json: outcome.body });
  });
  return requested;
}

test("approved owner shows identity, stats, verified badge and vehicles", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile` ? { profile: ownerProfile() } : null));

  await page.goto(`/users/${PROFILE_ID}`);

  const main = page.getByRole("main");
  await expect(page.getByRole("heading", { level: 1, name: "Trần Minh Khôi" })).toBeVisible();
  await expect(main.getByText("Chủ xe", { exact: true })).toBeVisible();
  await expect(main.getByText("Đã xác minh", { exact: true })).toBeVisible();
  await expect(page.getByText("Đang hoạt động", { exact: true })).toBeVisible();
  await expect(page.getByText("Thành viên từ 2024", { exact: true })).toBeVisible();

  const trips = page.locator("dl > div", { hasText: "Chuyến hoàn thành" });
  await expect(trips).toContainText("12");
  const rating = page.locator("dl > div", { hasText: "Điểm đánh giá" });
  await expect(rating).toContainText("4.8");

  await expect(page.getByRole("heading", { name: "Danh sách xe đang cho thuê" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Toyota Vios 1.5G/ })).toHaveAttribute("href", "/vehicle/1");
  await expect(page.getByRole("link", { name: /Honda City/ })).toBeVisible();

  await page.getByRole("tab", { name: /Đánh giá nhận được/ }).click();
  await expect(page.getByRole("heading", { name: "Đánh giá nhận được" })).toBeVisible();
  const reviewsSection = page.getByRole("region", { name: "Đánh giá nhận được" });
  await expect(reviewsSection.getByText("34 đánh giá", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Nguyễn Văn A" })).toBeVisible();
  await expect(page.getByText("Xe sạch, chủ thân thiện", { exact: true })).toBeVisible();
});

test("customer-only profile hides the vehicle section and shows rental stats", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile` ? { profile: customerProfile() } : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("main").getByText("Khách thuê", { exact: true })).toBeVisible();
  await expect(page.getByText("Đã xác minh", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "XE ĐANG CHO THUÊ" })).toHaveCount(0);

  const trips = page.locator("dl > div", { hasText: "Chuyến hoàn thành" });
  await expect(trips).toContainText("5");
  await expect(page.locator("dl > div", { hasText: "Xe đang cho thuê" })).toHaveCount(0);

  await expect(page.getByText("Chưa có đánh giá công khai", { exact: true })).toBeVisible();
});

test("customer profile shows received reviews in the shared two-column layout", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? {
        profile: customerProfile({
          averageRating: 4.7,
          totalReviewsReceived: 3,
          reviews: [
            {
              id: 31,
              reviewerId: 201,
              reviewerName: "Phạm Quốc Bảo",
              reviewerAvatar: null,
              rating: 5,
              comment: "Khách cẩn thận, trả xe đúng giờ",
              createdAt: "2026-10-20T00:00:00Z",
            },
          ],
        }),
      }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("main").getByText("Khách thuê", { exact: true })).toBeVisible();
  const rating = page.locator("dl > div", { hasText: "Điểm đánh giá" });
  await expect(rating).toContainText("4.7");
  await expect(page.getByRole("heading", { name: "Đánh giá nhận được" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Phạm Quốc Bảo" })).toBeVisible();
  await expect(page.getByText("Khách cẩn thận, trả xe đúng giờ", { exact: true })).toBeVisible();
  await expect(page.getByText(/Đang hiển thị 1 đánh giá gần nhất trong tổng 3/)).toBeVisible();
});

test("owner UI follows the backend isOwner flag, not the locally active role", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("movevn_auth_session", JSON.stringify({
    token: { accessToken: "public-profile-test", refreshToken: "", accessTokenJti: "test", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
    user: { userId: 60, fullName: "Khách hàng", email: "customer@example.invalid", roles: ["Customer"], status: "Active", isEmailVerified: true },
  })));
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile` ? { profile: ownerProfile() } : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("main").getByText("Chủ xe", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Danh sách xe đang cho thuê" })).toBeVisible();
  await expect(page.getByRole("main").getByText("Khách thuê", { exact: true })).toHaveCount(0);
});

test("verified badge only appears for a verified owner profile", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile` ? { profile: ownerProfile({ isVerified: false }) } : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("main").getByText("Chủ xe", { exact: true })).toBeVisible();
  await expect(page.getByText("Đã xác minh", { exact: true })).toHaveCount(0);
});

test("owner with no public vehicles or reviews shows explicit empty states", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? { profile: ownerProfile({ vehicles: [], reviews: [], totalVehicles: 0, totalReviewsReceived: 0, averageRating: null }) }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByText("Chưa có xe được công khai", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /Đánh giá nhận được/ }).click();
  await expect(page.getByText("Chưa có đánh giá công khai", { exact: true })).toBeVisible();
  await expect(page.locator("dl > div", { hasText: "Điểm đánh giá" })).toHaveCount(0);
});

test("more than six vehicles are collapsed behind a load-more button", async ({ page }) => {
  const vehicles = Array.from({ length: 8 }, (_, index) => ({
    id: index + 1,
    brandName: "Mẫu",
    modelName: `Xe số ${index + 1}`,
    variantName: null,
    vehicleType: "Car",
    year: 2022,
    pricePerDay: 500000,
    primaryImage: null,
    address: "Đà Nẵng",
  }));
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? { profile: ownerProfile({ vehicles, totalVehicles: 8 }) }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("link", { name: /Xe số 6/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Xe số 7/ })).toHaveCount(0);

  await page.getByRole("button", { name: /Xem thêm xe/ }).click();
  await expect(page.getByRole("link", { name: /Xe số 7/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Xe số 8/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Xem thêm xe/ })).toHaveCount(0);
});

test("owner vehicle list can be filtered by type and switched to list layout", async ({ page }) => {
  const vehicles = [
    { id: 1, brandName: "Toyota", modelName: "Vios", variantName: null, vehicleType: "Car", year: 2021, pricePerDay: 650000, primaryImage: null, address: "Đà Nẵng" },
    { id: 2, brandName: "Honda", modelName: "City", variantName: null, vehicleType: "Car", year: 2022, pricePerDay: 600000, primaryImage: null, address: "Hà Nội" },
    { id: 3, brandName: "Honda", modelName: "Vision", variantName: null, vehicleType: "Motorbike", year: 2023, pricePerDay: 150000, primaryImage: null, address: "Huế" },
    { id: 4, brandName: "Yamaha", modelName: "Exciter", variantName: null, vehicleType: "Motorbike", year: 2022, pricePerDay: 180000, primaryImage: null, address: "Đà Nẵng" },
  ];
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? { profile: ownerProfile({ vehicles, totalVehicles: 4 }) }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("link", { name: /Toyota Vios/ })).toBeVisible();
  await page.getByRole("button", { name: "Xe máy (2)" }).click();
  await expect(page.getByRole("link", { name: /Honda Vision/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Yamaha Exciter/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Toyota Vios/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Dạng danh sách" }).click();
  await expect(page.getByRole("button", { name: "Dạng danh sách" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /Honda Vision/ })).toBeVisible();
});

test("owner reviews can be filtered by rating and loaded in pages", async ({ page }) => {
  const reviews = [
    ...Array.from({ length: 5 }, (_, index) => ({
      id: 100 + index,
      reviewerId: 300 + index,
      reviewerName: `Năm sao ${index + 1}`,
      reviewerAvatar: null,
      rating: 5,
      comment: "Rất tốt",
      createdAt: "2026-10-19T00:00:00Z",
    })),
    ...Array.from({ length: 2 }, (_, index) => ({
      id: 200 + index,
      reviewerId: 400 + index,
      reviewerName: `Bốn sao ${index + 1}`,
      reviewerAvatar: null,
      rating: 4,
      comment: "Tốt",
      createdAt: "2026-10-18T00:00:00Z",
    })),
  ];
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? { profile: ownerProfile({ reviews, totalReviewsReceived: reviews.length }) }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);
  await page.getByRole("tab", { name: /Đánh giá nhận được/ }).click();

  const region = page.getByRole("region", { name: "Đánh giá nhận được" });
  await expect(region.locator("article")).toHaveCount(5);
  await region.getByRole("button", { name: /Xem thêm đánh giá/ }).click();
  await expect(region.locator("article")).toHaveCount(7);

  await region.getByRole("button", { name: "5 sao (5)" }).click();
  await expect(region.locator("article")).toHaveCount(5);
  await expect(region.getByRole("link", { name: /Bốn sao/ })).toHaveCount(0);

  await region.getByRole("button", { name: "4 sao (2)" }).click();
  await expect(region.locator("article")).toHaveCount(2);
  await expect(region.getByRole("link", { name: "Bốn sao 1" })).toBeVisible();
  await expect(region.getByRole("link", { name: "Năm sao 1" })).toHaveCount(0);
});

test("a missing user renders a not-found state", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? { status: 404, body: { status: false, message: "Người dùng không tồn tại." } }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByText("Không tìm thấy người dùng", { exact: true })).toBeVisible();
  await expect(page.getByText("Người dùng không tồn tại hoặc đã bị vô hiệu hoá.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Chưa tải được hồ sơ" })).toHaveCount(0);
});

test("a server failure renders an error state and the retry button recovers", async ({ page }) => {
  let failing = true;
  await mockApi(page, (pathname) => {
    if (pathname !== `/api/users/${PROFILE_ID}/profile`) return null;
    return failing
      ? { status: 500, body: { status: false, message: "Lỗi hệ thống." } }
      : { profile: ownerProfile() };
  });

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("heading", { name: "Chưa tải được hồ sơ" })).toBeVisible();
  failing = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Trần Minh Khôi" })).toBeVisible();
});

test("null optional fields render without breaking the profile", async ({ page }) => {
  await mockApi(page, (pathname) => (pathname === `/api/users/${PROFILE_ID}/profile`
    ? {
        profile: ownerProfile({
          avatarUrl: null,
          lastSeenAt: null,
          isOnline: false,
          averageRating: null,
          vehicles: [{ id: 3, brandName: "Kia", modelName: "Morning", variantName: null, vehicleType: "Car", year: 2020, pricePerDay: 400000, primaryImage: null, address: "Huế" }],
          reviews: [{ id: 11, reviewerId: 201, reviewerName: "Phạm Quốc Bảo", reviewerAvatar: null, rating: 4, comment: null, createdAt: "2026-10-18T00:00:00Z" }],
        }),
      }
    : null));

  await page.goto(`/users/${PROFILE_ID}`);

  await expect(page.getByRole("heading", { level: 1, name: "Trần Minh Khôi" })).toBeVisible();
  await expect(page.getByText("Kia Morning", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /Đánh giá nhận được/ }).click();
  await expect(page.getByRole("link", { name: "Phạm Quốc Bảo" })).toBeVisible();
  await expect(page.getByText("Đang hoạt động", { exact: true })).toHaveCount(0);
});
