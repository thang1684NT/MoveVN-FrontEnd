import type { Page } from "@playwright/test";

export const longEmail = "nguyen.thi.minh.anh.bo.phan.van.hanh@example.invalid";
export const longName = "Đinh Văn Thành – Kiểm tra hiển thị tài khoản chủ xe";

const user = {
  userId: 8, fullName: longName, email: longEmail, phone: "0900000077",
  roles: ["Customer", "Owner"], status: "Active", isEmailVerified: true,
  createdAt: "2026-10-01T00:00:00Z", updatedAt: "2026-10-01T00:00:00Z",
  totalBookingCount: 2, bookingCountAsCustomer: 1, bookingCountAsOwner: 1,
  ratingCountReceived: 1, ratingCountWritten: 1, averageRatingReceived: 4.5,
  verificationHistory: [], customerProfile: { nationalIdVerified: true, driverLicenseVerified: false },
  ownerProfile: { tier: "Standard", totalTrips: 1, isVerified: true, commissionRate: 10 },
};

const vehicle = {
  id: 77, ownerId: 8, ownerName: longName, ownerFullName: longName,
  brandId: 1, brandName: "Toyota", modelId: 1, modelName: "Vios", variantName: "G",
  vehicleType: "Car", year: 2026, licensePlate: "43A-000.77", odometerKm: 1000,
  pricePerDay: 1000000, depositPercent: 20, pricingMode: "Fixed", fixedPricePerDay: 1000000,
  securityRequiresDeposit: false, securityDepositAmount: 0, status: "Pending",
  address: "Hải Châu, Đà Nẵng", latitude: 16.0471, longitude: 108.2062,
  deliveryFreeRadiusKm: 5, deliveryFeePerKm: 10000, deliveryMaxRadiusKm: 50,
  platformFeeType: "Percent", platformFeeValue: 10, platformFeeMinFee: 0, platformFeeMaxFee: null,
  images: [], documents: [], features: [], surchargePolicies: [], busyPeriods: [],
  verificationLogs: [], createdAt: "2026-10-01T00:00:00Z",
};

export async function mockResponsiveContent(page: Page, role: "Admin" | "Staff" | "Customer", language: "vi" | "en") {
  await page.addInitScript(({ role, language }) => {
    localStorage.clear();
    localStorage.setItem("movevn-lang", language);
    localStorage.setItem("theme", "light");
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("movevn_auth_session", JSON.stringify({
      token: { accessToken: "isolated-responsive-content", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" },
      user: { userId: 10, fullName: "Layout reviewer", roles: [role], status: "Active", isEmailVerified: true },
    }));
  }, { role, language });
  await page.routeWebSocket(/\/hubs\//, socket => socket.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const message = JSON.parse(part);
      if (message.protocol) socket.send("{}\x1e");
      else if (message.invocationId) socket.send(JSON.stringify({ type: 3, invocationId: message.invocationId }) + "\x1e");
    }
  }));
  const headers = {
    "access-control-allow-origin": "http://127.0.0.1:5298", "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, x-signalr-user-agent, x-requested-with",
  };
  await page.route("**/hubs/**", route => route.fulfill({ headers, json: { negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] } }));
  const writes: string[] = [];
  await page.route("**/api/**", route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    const emptyPage = { items: [], totalCount: 0, totalPages: 0, page: 1, pageSize: 10 };
    let data: unknown = emptyPage;
    if (!["GET", "OPTIONS"].includes(request.method()) && !path.endsWith("/pricing-quote")) writes.push(path);
    if (/\/(admin|staff)\/users\/8$/.test(path)) data = user;
    else if (path.endsWith("/ratings")) data = { userId: 8, userFullName: longName, totalReceived: 0, totalWritten: 0, receivedAsOwner: [], receivedAsCustomer: [], writtenAsOwner: [], writtenAsCustomer: [] };
    else if (/\/(admin|staff)\/(vehicles|vehicle-listings|vehicle-documents)\/77$/.test(path)) data = vehicle;
    else if (path === "/api/public/vehicles/77") data = { ...vehicle, status: "Available" };
    else if (path.endsWith("/availability")) data = { vehicleId: 77, busyPeriods: [] };
    else if (path.endsWith("/images") || path.endsWith("/sessions") || path.endsWith("/logs") || path.includes("/catalog/") || path.endsWith("/navigation") || path.startsWith("/api/reviews/vehicle/")) data = [];
    else if (path.endsWith("/pricing-quote")) {
      const body = request.postDataJSON();
      const days = Math.max(1, Math.ceil((Date.parse(body.endDateTime) - Date.parse(body.startDateTime)) / 86400000));
      data = { quoteId: "responsive-quote", vehicleId: 77, ...body, dailyPrices: [], totalDynamicPrice: days * 1000000, rentalDays: days, averageDailyPrice: 1000000, expiresAt: "2099-01-01T00:00:00Z" };
    } else if (path === "/api/config/public") data = { deliveryFreeRadiusKm: 5, deliveryFeePerKm: 10000, deliveryMaxRadiusKm: 50 };
    else if (path === "/api/wallets/my-wallet") data = { balance: 123456789 };
    else if (path.includes("notifications")) data = { ...emptyPage, unreadCount: 0 };
    else if (path.includes("/ai/")) return route.fulfill({ headers, status: 503, json: { status: false, message: "Layout fixture: AI service unavailable." } });
    return route.fulfill({ headers, json: { status: true, data } });
  });
  return writes;
}
