import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../src/features/notifications/realtimeBookings.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function setup(pathname = "/owner/bookings/51") {
  const events = [], toasts = [];
  const context = {
    exports: {}, URL, Date,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    window: { location: { origin: "https://movevn.test", pathname }, dispatchEvent: event => events.push(event) },
    require: name => {
      if (name === "react") return {};
      if (name === "@/components/common/toastStore") return { showToast: toast => toasts.push(toast) };
      throw new Error(`Unexpected import: ${name}`);
    },
  };
  vm.runInNewContext(outputText, context);
  return { ...context.exports, events, toasts };
}

function notification(overrides = {}) {
  return {
    id: 10, type: "Payment", channel: "InApp", isRead: false,
    title: "Khách hàng đã thanh toán cọc", body: "BK51: Khách hàng đã thanh toán cọc thành công.",
    dataJson: JSON.stringify({ bookingId: 51, bookingCode: "BK51", status: "DepositPaid",
      roleTarget: "owner", targetPath: "/booking/51", action: "BookingDepositPaid" }),
    ...overrides,
  };
}

test("deposit payment notification refreshes the booking even when its detail page is open", () => {
  const app = setup("/booking/51");
  app.handleRealtimeBookingNotification(notification());
  assert.equal(app.events.length, 1);
  assert.equal(app.events[0].type, app.BOOKING_UPDATED_EVENT);
  assert.equal(app.events[0].detail.bookingId, 51);
  assert.equal(app.events[0].detail.status, "DepositPaid");
  assert.equal(app.events[0].detail.action, "BookingDepositPaid");
  assert.equal(app.toasts.length, 0);
});

test("booking events still refresh and deposit notifications elsewhere show a success toast", () => {
  const app = setup();
  for (const type of ["Booking", "Payment"]) app.handleRealtimeBookingNotification(notification({ type }));
  assert.equal(app.events.length, 2);
  assert.equal(app.toasts.length, 2);
  assert.equal(app.toasts[1].type, "success");
  assert.equal(app.toasts[1].targetPath, "/booking/51");
});

test("wallet top-ups, unrelated types, malformed data and email-only notifications do not refresh bookings", () => {
  const app = setup();
  for (const overrides of [
    { dataJson: JSON.stringify({ targetPath: "/account/wallet", action: "TopUp" }) },
    { type: "System" },
    { dataJson: "invalid-json" },
    { channel: "Email" },
  ]) app.handleRealtimeBookingNotification(notification(overrides));
  assert.equal(app.events.length, 0);
  assert.equal(app.toasts.length, 0);
});

test("read and Both-channel payment notifications still refresh without an extra toast for read items", () => {
  const app = setup();
  app.handleRealtimeBookingNotification(notification({ channel: "Both", isRead: true }));
  assert.equal(app.events.length, 1);
  assert.equal(app.toasts.length, 0);
});
