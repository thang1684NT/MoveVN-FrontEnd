// Local User Timing entries only. Never expose message text, user IDs or booking details.
function measure(stage: "accept" | "terminal" | "refresh", start: number, polls?: number) {
  const name = "movevn.assistant." + stage;
  try {
    if (performance.getEntriesByName(name, "measure").length >= 100) performance.clearMeasures(name);
    performance.measure(name, { start, detail: polls === undefined ? null : { polls } });
  } catch { /* User Timing is optional and must never affect sending. */ }
}

export function createAssistantTiming() {
  const inFlight = new Map<string, { start: number; polls: number }>();
  return {
    accepted(id: string, start: number) {
      measure("accept", start);
      inFlight.set(id, { start, polls: 0 });
    },
    polled(id: string) {
      const active = inFlight.get(id);
      if (active) active.polls++;
    },
    terminal(id: string) {
      const active = inFlight.get(id);
      if (!active) return;
      inFlight.delete(id);
      measure("terminal", active.start, active.polls);
    },
    refreshed(start: number) { measure("refresh", start); },
    reset() { inFlight.clear(); },
  };
}
