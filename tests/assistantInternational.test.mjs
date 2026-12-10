import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import ts from "typescript";

async function load(relative) {
  const source = await readFile(new URL(relative, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
}
const time = await load("../src/features/assistant/rentalTime.ts");
const protocol = await load("../src/features/assistant/assistantProtocol.ts");

test("a current rental snapshot clears removed dates instead of reviving old search dates", () => {
  const item = (rentalPeriod, rentalPeriodIsSnapshot = false) => ({ role: "assistant", status: "Completed", answer: protocol.decodeAnswer({
    content: "Rental proposal", cards: [], sources: [], actions: [], rentalPeriod, rentalPeriodIsSnapshot,
  }) });
  const old = item({ startAt: "2090-12-06T08:00:00+07:00", endAt: "2090-12-07T08:00:00+07:00" });
  const clearedReturn = item({ startAt: "2090-12-06T08:00:00+07:00" }, true);
  assert.deepEqual(protocol.conversationBookingPeriod([old, clearedReturn]), { startAt: "2090-12-06T08:00:00+07:00" });
  assert.deepEqual(protocol.conversationBookingPeriod([old, item(null, true)]), {});
  assert.deepEqual(protocol.conversationBookingPeriod([old, item(undefined)]), old.answer.rentalPeriod);
});

test("uncertain retries cannot merge identical questions referring to different cars", () => {
  const first = { vehicleId: 7, source: "assistant_card", sourceMessageId: "message-1" };
  const second = { ...first, vehicleId: 8 };
  assert.notEqual(protocol.assistantRequestKey("chat", "Tell me more about this car", first), protocol.assistantRequestKey("chat", "Tell me more about this car", second));
  assert.equal(protocol.assistantRequestKey("chat", " Tell me more about this car ", first), protocol.assistantRequestKey("chat", "Tell me more about this car", { ...first }));
});

test("Vietnam rental wall clocks round-trip independently of the device timezone", () => {
  for (const timezone of ["Europe/London", "America/New_York", "Asia/Ho_Chi_Minh"]) {
    process.env.TZ = timezone;
    const instant = time.rentalInstant({ date: "2090-06-21", time: "09:00" });
    assert.equal(instant, "2090-06-21T02:00:00.000Z");
    assert.deepEqual(time.rentalDateParts(instant), { date: "2090-06-21", time: "09:00" });
    assert.deepEqual(time.rentalDateParts("2090-06-21"), { date: "2090-06-21", time: "" });
  }
});

test("invalid or incomplete rental times never silently become valid instants", () => {
  assert.equal(time.rentalInstant({ date: "2090-02-30", time: "09:00" }), null);
  assert.equal(time.rentalInstant({ date: "2090-06-21", time: "" }), null);
  assert.equal(time.rentalInstant({ date: "2090-06-21", time: "24:00" }), null);
});

test("new chat dates replace stale drafts but same-day refinement retains an explicit clock", () => {
  assert.deepEqual(time.mergeRentalPeriod({ startAt: "2090-06-20T02:00:00Z", endAt: "2090-06-23T02:00:00Z" }, { startAt: "2090-06-21", endAt: "2090-06-23" }), {
    startAt: "2090-06-21", endAt: "2090-06-23T02:00:00Z",
  });
});

test("decoded answers preserve locale, nested dates and safe navigation only", () => {
  const result = protocol.decodeAnswer({ content: "Here are your cars.", replyLocale: "en", rentalPeriod: { startAt: "2090-06-21" },
    cards: [{ name: "vehicles.search", data: { appliedFilters: { startAt: "2090-06-21T09:00:00+07:00" }, items: [{ id: 7 }] } }],
    actions: [{ type: "OpenVehicle", resourceId: "7" }, { type: "OpenBooking", resourceId: "../admin" }, { type: "RequestHandoff" }], sources: [] });
  assert.equal(result.replyLocale, "en");
  assert.equal(result.rentalPeriod.startAt, "2090-06-21");
  assert.equal(result.cards[0].data.appliedFilters.startAt, "2090-06-21T09:00:00+07:00");
  assert.deepEqual(result.actions, [{ type: "OpenVehicle", resourceId: "7" }, { type: "RequestHandoff" }]);
  assert.equal(protocol.decodeAnswer({ ...result, replyLocale: "fr" }).replyLocale, undefined);
});

test("later informational replies cannot erase corrected dates when an old car is selected", () => {
  const answer = (rentalPeriod, cards = []) => ({ content: "Info", cards, rentalPeriod, sources: [], actions: [] });
  const items = [
    { role: "assistant", status: "Completed", answer: answer(undefined, [{ data: { startDate: "2090-06-20", endDate: "2090-06-22" } }]) },
    { role: "assistant", status: "Completed", answer: answer({ startAt: "2090-06-21", endAt: "2090-06-23" }) },
    { role: "assistant", status: "Completed", answer: answer(undefined) },
  ];
  assert.deepEqual(protocol.conversationBookingPeriod(items, { startAt: "2090-06-20" }), { startAt: "2090-06-21", endAt: "2090-06-23" });
});

test("short booking replies progressively fill the form even without repeated vehicle cards", () => {
  const periods = [
    { startAt: "2090-06-21", endAt: "2090-06-23" },
    { startAt: "2090-06-21T12:00:00+07:00", endAt: "2090-06-23" },
    { startAt: "2090-06-21T12:00:00+07:00", endAt: "2090-06-23T12:00:00+07:00" },
  ];
  const items = periods.map(rentalPeriod => ({ role: "assistant", status: "Completed", answer: protocol.decodeAnswer({
    content: "Selected rental schedule", cards: [], sources: [], actions: [], rentalPeriod,
  }) }));
  assert.deepEqual(protocol.conversationBookingPeriod(items), periods[2]);
  assert.deepEqual(time.rentalDateParts(protocol.conversationBookingPeriod(items).startAt), { date: "2090-06-21", time: "12:00" });
  assert.deepEqual(time.rentalDateParts(protocol.conversationBookingPeriod(items).endAt), { date: "2090-06-23", time: "12:00" });
});
