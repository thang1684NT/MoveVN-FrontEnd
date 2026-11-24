# Assistant QA — 2026-11-11

The subsequent [quick-booking recheck](QUICK_BOOKING_QA.md) records 68 web browser checks, 57 backend checks and 124 mobile assistant checks, including the vehicle-selector accessibility fix. The full-suite counts below describe the earlier full runs.

## Web verification

- Production build, TypeScript check and VI/EN translation-key check pass.
- All 25 Node unit tests pass.
- Browser suite: 150 passed, 2 platform-specific skips, 0 failures across desktop and mobile viewports. Each skipped case runs on its intended viewport in the other project.
- The browser suite uses isolated API and SignalR fixtures. It does not submit real bookings, payments or support requests.

Covered scenarios include language switching and historical reply labels, translated transmission/fuel labels on historical cards, English conversations on a Vietnamese site, sources and safe navigation, queue/status polling, lost-response retries, different cars with identical question text, conversation switching, draft preservation, IME/multiline input, stale responses, support consent, quote expiration, price-change consent, date corrections, reopening a saved form, state-service failure, and Vietnam rental time while the browser uses London/New York time.

The wider chat suite also checks direct-message room isolation, reconnects, unread counts, image attachments, reply drafts, mobile navigation and light/dark layout. Its failures exposed and fixed a desktop height calculation that omitted the actual bottom padding, plus stale test selectors for the current chat chooser.

Screenshots are generated under `test-results/`; the English assistant and Vietnam-time form were visually inspected on both viewport sizes.

## Reproduce

```powershell
pnpm test:assistant
pnpm build
pnpm i18n:check
node --test tests/*.test.mjs
```

The assistant test command starts and stops Vite automatically when needed. Set `PLAYWRIGHT_BASE_URL` to use an existing development server. It runs only the assistant/direct-chat fixture suites, including both viewports.

## Other layers

Backend real-storage, Python provider and mobile runtime results are tracked separately; web fixture tests do not establish model accuracy or native Android/iOS behavior. The deployment sequence and per-language production monitoring are documented in `MoveVN-Backend/docs/ASSISTANT_BILINGUAL_ROLLOUT.md`.

The final backend suite passes 2,878 tests with zero failures and zero skips, including 389 assistant tests. It runs against isolated PostgreSQL, Mongo replica-set, pgvector migrations and Redis REST concurrency infrastructure. The final TRX report is `MoveVN-Backend/artifacts/selftest/backend-full-final-verified.trx`; reproduction commands and the test-only fixture corrections are in the rollout document.

The final Python suite passes 207 tests with zero failures and zero skips. Replaying all 35 delivered v2 answers through the final public completion path passes the offline quality/safety gates (17 VI, 18 EN); four VI answers require bounded repair and deterministic fallback. This uses saved responses and makes no model calls. The detailed [Python QA report](../../MoveVN-Python/docs/ASSISTANT_QA_2026-11-11.md) separates original generation, strict regrading and final guard replay with version fingerprints.

Fresh model acceptance remains incomplete because the four configured provider keys reached their daily token quota. The stopped acceptance-v2 run contains 38 output attempts (19 per language, including three timeouts); 22 output attempts and all 60 NLU cases remain unfinished on that generation. It also exposed actual VI response defects, which were repaired afterward. Earlier scores and offline guard replays must not be presented as a complete final-code live pass rate. The fresh three-turn C#→Python orchestration harness builds successfully but has not executed due to the same quota. Numeric diagnostics are saved in `MoveVN-Python/artifacts/provider-quota-capacity.json`, without credentials.

Mobile's full suite passes 587 tests (123 assistant tests), TypeScript checking and Expo web export. A regression through the actual screen and booking funnel confirms an old card cannot PATCH stale dates over a saved customer form. The final exported build was also exercised in a browser at 390×844 and 390×520 with America/New_York time: VI↔EN, translated enum labels, multiline input and old-card reopening all pass without page or console errors. Reopening the historical 20 April card preserves the saved 21 April 09:00 Vietnam time; its request PATCHes only `vehicleId`. Final screenshots and request traces are preserved in `MoveVN-Mobile/dist/mobile-qa-final-evidence/`; earlier evidence remains in `dist/mobile-qa/`.

Android native runtime remains unverified. Automatic approval review rejected the official Expo Go APK download and headless AVD startup before execution with `blocked by policy`; it supplied no further reason. No native emulator was started. iOS runtime was not exercised on this Windows host.
