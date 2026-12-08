import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = await readFile(new URL("../src/features/notifications/notificationConnection.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });

function setup() {
  const connections = [], notifications = [], disputes = [], bookings = [];
  let user = { userId: 9 };
  let release;
  let reject;
  let ready = new Promise((resolve, fail) => { release = resolve; reject = fail; });
  class Connection {
    state = "Disconnected";
    handlers = new Map();
    starts = 0;
    stops = 0;
    on(event, handler) { this.handlers.set(event, handler); }
    async start() { this.starts++; this.state = "Connecting"; await ready; this.state = "Connected"; }
    async stop() { this.stops++; this.state = "Disconnected"; }
  }
  class Builder {
    withUrl() { return this; }
    withAutomaticReconnect() { return this; }
    configureLogging() { return this; }
    build() { const connection = new Connection(); connections.push(connection); return connection; }
  }
  const store = { prependNotification: value => notifications.push(value), setItems() {}, setUnreadCount() {}, reset() {} };
  const imports = {
    "@microsoft/signalr": { HubConnectionBuilder: Builder, HubConnectionState: { Connected: "Connected", Connecting: "Connecting", Reconnecting: "Reconnecting" }, LogLevel: { Warning: "Warning" } },
    "@/features/auth/hooks/useAuth": { getToken: () => "test-token", getAuthUser: () => user },
    "@/features/notifications/useNotifications": { useNotificationStore: { getState: () => store } },
    "@/features/notifications/realtimeBookings": { handleRealtimeBookingNotification: value => bookings.push(value) },
    "@/features/notifications/realtimeDisputes": { handleRealtimeDisputeNotification: value => disputes.push(value) },
    "@/features/notifications/services/notificationService": { getNotifications: async () => ({ items: [] }) },
    "@/services/apiClient": { getApiBaseUrl: () => "https://example.invalid" },
  };
  const context = { exports: {}, require: name => { if (!(name in imports)) throw new Error(`Unexpected import: ${name}`); return imports[name]; } };
  vm.runInNewContext(outputText, context);
  return { ...context.exports, connections, notifications, disputes, bookings, release: () => release(), reject: () => reject(new Error("offline")),
    setUser: id => { user = { userId: id }; }, retryReady: () => { ready = Promise.resolve(); } };
}

test("concurrent mounts share one pending connection and both await readiness", async () => {
  const app = setup();
  const first = app.startNotificationConnection();
  let secondReady = false;
  const second = app.startNotificationConnection().then(() => { secondReady = true; });
  await Promise.resolve();
  assert.equal(secondReady, false);
  assert.equal(app.connections.length, 1);
  assert.equal(app.connections[0].starts, 1);
  assert.equal(app.connections[0].stops, 0);
  app.release();
  await Promise.all([first, second]);
  await app.startNotificationConnection();
  assert.equal(app.connections[0].starts, 1);
  const notification = { id: 77, type: "Dispute", channel: "InApp" };
  app.connections[0].handlers.get("notification.created")({ notification, unreadCount: 1 });
  assert.equal(app.notifications[0], notification);
  assert.equal(app.disputes[0], notification);
  assert.equal(app.bookings[0], notification);
});

test("an automatically reconnecting connection is retained for the same user", async () => {
  const app = setup();
  const pending = app.startNotificationConnection(); app.release(); await pending;
  app.connections[0].state = "Reconnecting";
  await app.startNotificationConnection();
  assert.equal(app.connections.length, 1);
  assert.equal(app.connections[0].starts, 1);
  assert.equal(app.connections[0].stops, 0);
});

test("switching users stops the old connection before starting the new one", async () => {
  const app = setup();
  const pending = app.startNotificationConnection(); app.release(); await pending;
  app.setUser(40);
  await app.startNotificationConnection();
  assert.equal(app.connections.length, 2);
  assert.equal(app.connections[0].stops, 1);
  assert.equal(app.connections[1].state, "Connected");
});

test("a failed handshake can be retried without leaving a pending promise", async () => {
  const app = setup();
  const pending = app.startNotificationConnection();
  app.reject();
  await assert.rejects(pending, /offline/);
  app.connections[0].state = "Disconnected";
  app.retryReady();
  await app.startNotificationConnection();
  assert.equal(app.connections[0].starts, 2);
  assert.equal(app.connections[0].state, "Connected");
});
