# Quick booking recheck — 2026-11-11

Quick booking is still present. On web, a signed-in Customer opens **AI assistant → vehicle card → Đặt xe nhanh / Quick booking**. The button is shown after a vehicle result exists. Mobile also has the quick-booking banner and **Đặt xe này / Book this car** on vehicle cards.

| Layer | Latest focused result |
| --- | --- |
| Web browser, desktop and mobile viewports | 68 passed, 0 failed, 0 skipped |
| Backend service/integration, isolated PostgreSQL and Mongo | 57 passed, 0 failed, 0 skipped |
| Mobile booking/screen component tests | 51 passed |
| All mobile assistant component/protocol tests | 124 passed |

The web run covers selected vehicles, all booking steps, date validation/corrections, missing dates, old-card reopening, promotions, delivery coordinates, quote changes, confirmation expiry, payment-link failure and successful navigation to the created fixture booking. The four entry tests verify guest restrictions and that the web header does not offer quick booking before a vehicle card exists.

Backend checks also exercise concurrent confirmation, rollback, lost-response replay and idempotency. Three added regressions cover completing a vehicle-only draft, invalidating an old token after date changes, and retaining exactly one booking when payment-link creation fails. No production backend change was needed.

Mobile's final Expo web export was exercised through all five steps in a browser using America/New_York time. The selected vehicle remains 7; reopening an old 20 April card preserves the saved 21 April 09:00 Vietnam pickup. Prepare uses the current draft version; confirmation happens only after a click. An injected HTTP 410 displays the expiry error, and an expired replacement token disables confirmation. TypeScript and Expo export pass. Testing found and fixed the missing web ARIA checked state on the assistant vehicle selector; native accessibility state is retained.

UI tests use isolated API fixtures; backend integration writes only to disposable databases. Model, real payment and production booking services are not called. Android/iOS native runtime is outside this recheck.

## Evidence

- Web screenshots: `test-results/assistant-booking-successf-ce76e-ing-details-and-closes-chat-{desktop,mobile}/chatbot-booking-details.png`.
- [Backend focused report](../../MoveVN-Backend/artifacts/selftest/quick-booking-focused.trx).
- [Mobile browser report](../../MoveVN-Mobile/dist/mobile-quick-booking-qa/browser-qa.json), [confirmation](../../MoveVN-Mobile/dist/mobile-quick-booking-qa/assistant-mobile-confirmation.png), [expiry](../../MoveVN-Mobile/dist/mobile-quick-booking-qa/assistant-mobile-confirmation-expired.png).

The intentional expiry test generates one HTTP 410 console entry; there are no unexpected console errors or page exceptions. Temporary servers and isolated test containers were stopped afterward; the existing PostgreSQL instance was preserved.

## Reproduce the web checks

```powershell
pnpm exec playwright test --config=playwright.assistant.config.ts tests/e2e/assistant-booking.spec.ts tests/e2e/assistant-international.spec.ts
pnpm exec playwright test --config=playwright.assistant.config.ts tests/e2e/assistant.spec.ts --grep "guest sees neither|quick booking is not offered" --output test-results/quick-booking-entry
```
