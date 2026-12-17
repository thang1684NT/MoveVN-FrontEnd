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
const { createAssistantSync } = await load("../src/features/assistant/assistantSync.ts");
const { createAssistantTiming } = await load("../src/features/assistant/assistantTiming.ts");

test("socket bursts and reconnects share one history/list read and keep a trailing update", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const reads = [];
  const lists = [];
  let finish;
  const first = new Promise(resolve => { finish = resolve; });
  const sync = createAssistantSync({
    poll: async () => {}, nextDelay: () => null, onPollError: assert.fail,
    refreshList: async () => { lists.push(true); },
    refresh: (signal, notifyDraft) => {
      reads.push(notifyDraft);
      return first;
    },
  });
  sync.requestRefresh(false, true);
  sync.requestRefresh(true, true);
  sync.requestRefresh();
  t.mock.timers.tick(0);
  assert.deepEqual(reads, [true]);
  assert.equal(lists.length, 1);
  sync.requestRefresh(true);
  sync.requestRefresh();
  t.mock.timers.tick(100);
  assert.equal(reads.length, 1);
  finish();
  await first;
  t.mock.timers.tick(50);
  assert.deepEqual(reads, [true, false]);
  assert.equal(lists.length, 2);
  sync.dispose();
});

test("one active status read survives rerenders and the conversation cancels all work on close", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const polls = [];
  let finish;
  const first = new Promise(resolve => { finish = resolve; });
  const sync = createAssistantSync({
    poll: signal => { polls.push(signal); return first; }, nextDelay: () => 1200,
    refresh: assert.fail, refreshList: assert.fail, onPollError: assert.fail,
  });
  sync.wake(); sync.wake();
  t.mock.timers.tick(1);
  sync.wake(true); sync.wake();
  t.mock.timers.tick(5000);
  assert.equal(polls.length, 1);
  finish();
  await first;
  t.mock.timers.tick(1201);
  assert.equal(polls.length, 2);
  sync.requestRefresh(true);
  sync.dispose();
  assert.ok(polls[1].aborted);
  t.mock.timers.tick(10000);
  assert.equal(polls.length, 2);
});

test("a slow conversation list never holds newer answers and list reads stay serialized", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let listReads = 0;
  let historyReads = 0;
  let release;
  const blocked = new Promise(resolve => { release = resolve; });
  const sync = createAssistantSync({
    nextDelay: () => null, poll: assert.fail, onPollError: assert.fail,
    refresh: async () => { historyReads++; },
    refreshList: () => { listReads++; return blocked; },
  });
  sync.requestRefresh(true);
  t.mock.timers.tick(0);
  await Promise.resolve();
  sync.requestRefresh(true, true);
  t.mock.timers.tick(0);
  await Promise.resolve();
  assert.equal(historyReads, 2);
  assert.equal(listReads, 1);
  release();
  await blocked;
  t.mock.timers.tick(0);
  assert.equal(listReads, 2);
  sync.dispose();
});

test("local user timing records one terminal duration and poll count without identifiers", () => {
  const timing = createAssistantTiming();
  const before = performance.getEntriesByName("movevn.assistant.terminal", "measure").length;
  timing.accepted("request-1", performance.now());
  timing.polled("request-1"); timing.polled("request-1");
  timing.terminal("request-1"); timing.terminal("request-1");
  timing.accepted("request-2", performance.now());
  timing.reset(); timing.terminal("request-2");
  const entries = performance.getEntriesByName("movevn.assistant.terminal", "measure");
  assert.equal(entries.length, before + 1);
  assert.deepEqual(entries.at(-1).detail, { polls: 2 });
  assert.equal(JSON.stringify(entries).includes("request-1"), false);
});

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
