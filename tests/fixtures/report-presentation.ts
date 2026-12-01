import type { Page } from "@playwright/test";
import type { BookingFinancialAmounts } from "../../src/features/reporting/types";
const corsHeaders = (origin?: string) => ({ "access-control-allow-origin": origin ?? "http://127.0.0.1:5298", "access-control-allow-credentials": "true", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "authorization, content-type, x-signalr-user-agent, x-requested-with" });

export const amounts: BookingFinancialAmounts = {
  bookingValue: 3000000, depositRequired: 900000, directPaymentPlanned: 2100000, securityDeposit: 5000000,
  platformFeePlanned: 300000, deliveryFee: 100000, promotionDiscount: 200000,
  onlineCollected: 1200000, onlineRefunded: 300000, onlineNet: 900000, escrowHeld: 900000,
  platformFeeRecorded: 150000, ownerWalletNet: 450000, sponsorSubsidy: 100000,
  surcharges: 120000, surchargesPaid: 70000, surchargesOutstanding: 50000,
};

export async function setupReport(page: Page, options: { role?: string; dark?: boolean; language?: string; fail?: boolean; missing?: boolean } = {}) {
  const role = options.role ?? "Admin";
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(({ role, dark, language }) => {
    localStorage.setItem("movevn_auth_session", JSON.stringify({ token: { accessToken: "ui-test-only", refreshToken: "", accessTokenExpiresAt: "2099-01-01T00:00:00Z" }, user: { userId: 1, fullName: "Kiểm thử báo cáo", roles: [role], status: "Active", isEmailVerified: true } }));
    localStorage.setItem("movevn_active_role", role);
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("movevn-lang", language ?? "vi");
  }, { role, dark: options.dark, language: options.language });
  await page.routeWebSocket(/\/hubs\//, ws => ws.onMessage(raw => {
    for (const part of String(raw).split("\x1e").filter(Boolean)) {
      const data = JSON.parse(part);
      if (data.protocol) ws.send("{}\x1e");
      else if (data.invocationId) ws.send(JSON.stringify({ type: 3, invocationId: data.invocationId }) + "\x1e");
    }
  }));
  await page.route("**/hubs/**", route => route.fulfill({ headers: corsHeaders(route.request().headers().origin), contentType: "application/json", body: JSON.stringify({ negotiateVersion: 1, connectionId: "test", connectionToken: "test", availableTransports: [{ transport: "WebSockets", transferFormats: ["Text"] }] }) }));
  const requests: URL[] = [];
  const statisticsRequests: URL[] = [];
  const writes: string[] = [];
  const explorerRequests: URL[] = [];
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/api/reports/statistics/")) explorerRequests.push(url);
    if (!["GET", "OPTIONS"].includes(route.request().method())) writes.push(url.pathname);
    let data: unknown = { items: [], unreadCount: 0, totalCount: 0 };
    if (url.pathname === "/api/reports/statistics") {
      statisticsRequests.push(url);
      const period = { fromDate: url.searchParams.get("fromDate") ?? "2026-11-01", toDate: url.searchParams.get("toDate") ?? "2026-11-27", granularity: url.searchParams.get("granularity") ?? "day", days: 27 };
      const metrics = Object.fromEntries("bookingsCreated completedBookings cancelledBookings rejectedBookings completionEvents bookingValue recordedRevenue revenueTransactions newUsers newVehicles ticketsCreated ticketsResolved averageResolutionHours disputesCreated disputesResolved completionRate cancellationRate".split(" ").map(key => [key, 0]));
      data = { period, comparisonPeriod: period, generatedAt: "2026-11-27T10:00:00Z", timeZone: "Asia/Ho_Chi_Minh", summary: { ...metrics, bookingsCreated: 12, recordedRevenue: 450000, bookingValue: 3000000, completedBookings: 6, cancelledBookings: 2, rejectedBookings: 1, completionEvents: 6, completionRate: 50, cancellationRate: 16.67, newUsers: 5, newVehicles: 2, ticketsCreated: 4, ticketsResolved: 2, averageResolutionHours: 2.5 }, previousSummary: { ...metrics, bookingsCreated: 8, recordedRevenue: 300000, newUsers: 6, newVehicles: 2 },
        bookingFinancials: options.missing ? undefined : amounts,
        snapshot: { totalUsers: 0, activeUsers: 0, totalVehicles: 0, approvedVehicles: 0, pendingVehicles: 0, pendingBookings: 0, activeBookings: 0, openTickets: 0, unassignedTickets: 0, urgentTickets: 0, openDisputes: 0 },
        trend: [1,3,0,2,1,2,3].map((count, index) => ({ period: `2026-11-${String(index+1).padStart(2,"0")}`, label: `${index+1}/11/2026`, bookingsCreated: count, completionEvents: [0,1,1,0,1,2,1][index], recordedRevenue: [0,100000,0,150000,0,100000,100000][index], newUsers: [1,2,0,0,1,0,1][index], newVehicles: [0,1,0,0,1,0,0][index], ticketsCreated: [0,1,1,0,1,0,1][index], ticketsResolved: 0 })), bookingStatuses: [{ key: "Completed", count: 6 }, { key: "Cancelled", count: 2 }, { key: "Pending", count: 2 }, { key: "InProgress", count: 2 }, { key: "Rejected", count: 0 }], vehicleTypes: [{key: "Car", count: 8}, {key: "Motorbike", count: 4}], ticketStatuses: [], ticketCategories: [], ticketPriorities: [], disputeStatuses: [], topVehicles: ["Toyota Vios", "Honda City", "VinFast VF 5", "Honda Vision", "Honda Winner X"].map((name,index) => ({vehicleId: index+1, vehicleName: name, vehicleType: index < 3 ? "Car" : "Motorbike", bookingsCreated: [4,3,2,2,1][index], completedBookings: [2,2,1,1,0][index], completedBookingValue: [1000000,800000,600000,400000,0][index]})), staffPerformance: [{staffId: 7, staffName: "Nhân viên hỗ trợ", assignedTickets: 4, openTickets: 2, resolvedInPeriod: 2, averageResolutionHours: 2.5}] };
    } else if (url.pathname === "/api/reports/statistics/bookings") {
      requests.push(url);
      if (options.fail) return route.fulfill({ headers: corsHeaders(route.request().headers().origin), status: 503, contentType: "application/json", body: JSON.stringify({ status: false, message: "Không thể tải dòng tiền" }) });
      const pageIndex = Number(url.searchParams.get("page"));
      const empty = url.searchParams.get("keyword") === "empty";
      data = { summary: { totalCreated: 12, statusesInPeriod: [] }, financials: options.missing ? undefined : amounts,
        history: { totalCount: empty ? 0 : 12, page: pageIndex, pageSize: 10, items: empty ? [] : [{ id: pageIndex, bookingCode: `MV-FIN-${pageIndex}`, vehicleId: 1, vehicleName: "Toyota Vios", customerName: "Nguyễn An", ownerName: "Trần Bình", status: "Completed", createdAt: "2026-11-02T00:00:00Z", startDate: "2026-11-05T03:00:00Z", endDate: "2026-11-07T03:00:00Z", totalAmount: 3000000, financials: options.missing ? undefined : amounts }] } };
    }
    if (url.pathname === "/api/reports/statistics/vehicles") data = { totalVehicles: 1, vehiclesWithBookings: 1, vehiclesWithoutBookings: 0, daily: [{ date: "2026-11-01", vehiclesWithBookings: 1, bookings: 2 }], vehicles: { items: [{ vehicleId: 1, vehicleName: "Toyota Vios", licensePlate: "43A-TEST", vehicleType: "Car", status: "Approved", bookings: 2, bookedDays: 4 }], totalCount: 1, page: 1, pageSize: 10 } };
    if (url.pathname === "/api/reports/statistics/users") data = { newAccounts: 1, newAccountTrend: [{ period: "2026-11-01", newAccounts: 1 }], accounts: { items: [{ userId: 11, fullName: "Nguyễn An", status: "Active", roles: ["Customer"], createdAt: "2026-11-01T00:00:00Z" }], totalCount: 1, page: 1, pageSize: 10 }, activity: { available: true, totalEvents: 2, activeUsers: 1, trend: [{ period: "2026-11-01", events: 2, activeUsers: 1 }], eventTypes: [{ event: "LoginSucceeded", count: 2 }] } };
    if (url.pathname === "/api/reports/statistics/verification") data = { snapshotAt: "2026-11-27T10:00:00Z", otp: { created: 2, used: 1, unused: 1, failedAttempts: 0, successfulInPeriod: 1, usedWithoutTimestamp: 0, purposes: [] }, nationalId: { submitted: 1, applicants: 1, verifiedInPeriod: 1, verifiedWithoutTimestamp: 0, statuses: [{ status: "Verified", count: 1, percentage: 100 }] } };
    if (/^\/api\/bookings\/\d+$/.test(url.pathname)) {
      const id = Number(url.pathname.split("/").at(-1));
      data = { id, bookingCode: `MV-FIN-${id}`, vehicleId: 1, vehicleName: "Toyota Vios", customerId: 11, ownerId: 12, status: "Completed", totalAmount: 3000000, depositAmount: 900000, platformFee: 300000, totalDays: 2, createdAt: "2026-11-02T00:00:00Z", startDate: "2026-11-05T03:00:00Z", endDate: "2026-11-07T03:00:00Z", pickupAddress: "Da Nang", returnAddress: "Da Nang", statusHistory: [], pricingDetails: [], surchargeTerms: [] };
    }
    if (url.pathname.includes("/contracts/") || url.pathname.endsWith("/inspection-reports")) data = [];
    if (url.pathname === "/api/reports/statistics/export") return route.fulfill({ headers: corsHeaders(route.request().headers().origin), contentType: "text/csv", body: "period,bookingsCreated\n2026-11-01,12" });
    await route.fulfill({ headers: corsHeaders(route.request().headers().origin), contentType: "application/json", body: JSON.stringify({ status: true, message: "OK", data }) });
  });
  return { errors, requests, statisticsRequests, explorerRequests, writes };
}
