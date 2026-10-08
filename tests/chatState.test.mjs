import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/features/chat/chatState.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const { sortRooms, updateRoom, mergeMessages, getCounterpart, getInitials } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const room = (id, overrides = {}) => ({ id, customerId: 1, customerName: "Khách A", ownerId: 2, ownerName: "Chủ xe B", participants: [], unreadCount: 2, createdAt: "2026-07-01T00:00:00Z", updatedAt: "2026-07-01T00:00:00Z", ...overrides });
const message = (id, roomId, overrides = {}) => ({ id, roomId, content: id, sentAt: "2026-07-03T00:00:00Z", isRead: false, ...overrides });

test("opening a room never moves it above newer activity", () => {
  const a = room("a", { lastMessage: { text: "Newer", sentAt: "2026-07-03T00:00:00Z" } });
  const b = room("b");
  assert.deepEqual(updateRoom([a, b], { ...b, updatedAt: "2026-10-08T00:00:00Z" }, 0).map((r) => r.id), ["a", "b"]);
  assert.deepEqual(sortRooms([room("z"), room("a")]).map((r) => r.id), ["a", "z"]);
});

test("late read responses cannot replace newer previews or unread counts", () => {
  const a = room("a", { lastMessage: { text: "New", sentAt: "2026-07-03T00:00:00Z" } });
  const merged = updateRoom([a], room("a", { lastMessage: { text: "Old", sentAt: "2026-07-02T00:00:00Z" }, unreadCount: 0 }))[0];
  assert.equal(merged.lastMessage.text, "New");
  assert.equal(merged.unreadCount, 2);
});

test("counterpart follows booking parties even with missing, reordered or string IDs", () => {
  assert.equal(getCounterpart(room("a"), 2).fullName, "Khách A");
  assert.equal(getCounterpart(room("a"), 1).fullName, "Chủ xe B");
  const a = room("a", { customerId: "1", ownerId: "2", customerName: "Customer", participants: [{ userId: "2", fullName: "Self" }, { userId: "1", fullName: "Correct customer" }] });
  assert.equal(getCounterpart(a, 2).fullName, "Correct customer");
  assert.equal(getCounterpart(room("a", { customerName: "Customer" }), 2).fullName, "Khách thuê #1");
  const legacy = room("legacy", { customerId: 0, ownerId: 0, customerName: "Customer", ownerName: "Owner", participants: [{ userId: 2, fullName: "Self", role: "Owner" }, { userId: 9, fullName: "Staff", role: "Staff" }, { userId: 1, fullName: "Legacy customer", role: "Customer" }] });
  assert.equal(getCounterpart(legacy, 2).fullName, "Legacy customer");
  assert.equal(getCounterpart(legacy, 2).role, "Customer");
  assert.equal(getInitials("  Nguyễn   Văn A "), "VA");
});

test("HTTP and socket messages merge without duplicates, cross-room leakage or lost receipts", () => {
  const result = mergeMessages("a", [message("one", "a", { isRead: true })], [message("one", "a"), message("foreign", "b"), message("two", "a")]);
  assert.deepEqual(result.map((m) => m.id), ["one", "two"]);
  assert.equal(result[0].isRead, true);
});
