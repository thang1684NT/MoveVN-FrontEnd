# Implementation and verification — 24 October 2026

Branch: `feature/de180783-web-design-system`, based on web development commit `aeedc5d`. Existing approved logo work was preserved. Changes are local; no push, merge or deployment was performed.

## Delivered

- A single Be Vietnam Pro typography scale and semantic light/dark palette in `tokens.css`, exposed through the existing Tailwind system. Removed competing theme overrides, duplicated font loading and decorative button glows.
- Shared controls, page headers, KPI cards, panels, pagination, form associations, feedback surfaces and table typography. Presentation classes were migrated across public, authentication, account, customer, owner, staff and admin modules.
- A working mobile operations drawer, 256/72 px sidebar, wrapping labels, skip links, document-level persistent theme and keyboard-safe shared dialogs. Sidebar navigation and expansion no longer nest interactive buttons.
- A focused homepage/search composition, compact feature/destination cards and a responsive authentication layout with the existing illustration and approved logo sizes.
- Removed fabricated fallback vehicles, prices, ratings and locations from the homepage. Actual vehicles reuse the shared vehicle card. API failures and empty results have distinct states.
- Responsive owner/report trend charts with readable SVG coordinates, integer count ticks, preserved negative values, keyboard/pointer interaction, honest period labels and expandable real-value data tables.
- Recoverable load errors for favorites, vehicle moderation lists/details and staff/admin moderation overviews. Mobile calendar columns no longer cover interactive day cells.
- No backend/database, service contracts, permissions, payment calculations or native React Native changes. No new packages.

## Executed checks

| Check | Actual result |
| --- | --- |
| `npm run check` | Passed after source changes |
| `npm run build` | Passed; see build notes below |
| `git diff --check` | Passed |
| Full repository ESLint | 107 errors / 33 warnings, identical to the pre-change baseline; new design-system files have no lint findings |
| Existing workflow regression suite | **210 passed**, desktop and mobile Chrome, after restoring numeric pagination button names and updating one stale profile fixture |
| Route inventory smoke | 176 route entries × desktop-light/mobile-dark. Initial full run: **397 passed / 5 failed out of 402 checks** including responsive and visual scenarios. Failures were four missing moderation error handlers and one 30-second multi-route test timeout under concurrent load. Fixed handlers; reran affected routes and the complete width matrix successfully as described below. The initial run is not represented as a single green run. |
| Final targeted design-system verification | **32 passed**: all nine widths in both themes, the four moderation route/theme combinations, mobile drawer, theme transitions, shared modal keyboard/theme behavior, contrast and removal of fabricated homepage data |
| Visual/AA/modal supplement | **14 passed**, including eight desktop/mobile visual captures, core color contrast, dialog focus and homepage API error behavior |
| Responsive chart interaction supplement | **2 passed**: readable chart height, keyboard period selection, tooltip value, equivalent data table and overflow on desktop and phone |

The width matrix is **320, 360, 375, 390, 768, 1024, 1280, 1440 and 1920 px**. Each responsive-family case visits the homepage, discovery, owner analytics, booking requests, support, account and chat. Authentication has separate cases at every width. The final matrix checks actual document overflow as well as reporting offending elements; it does not hide document overflow to pass.

Successful workflow fixtures cover booking price calculations; check-in/check-out revisions, photos, surcharge submission and settlement consent; owner analytics, filters, pagination and Excel download; fleet calendar periods and booking links; owner support create/reply/attachments/permissions/polling; public profiles and review replies; report templates/schedules/history/download errors; violation reporting and staff/admin decisions. No requests in these scenarios mutate a live backend.

The violations test fixture was updated to the existing `PublicUserProfile` shape (`completedTripsAsOwner`, `completedTripsAsCustomer`, `totalReviewsReceived`) because its old fields crashed the profile before the reporting action could be tested. The regression runner uses the same Vietnam timezone as the established checkout configuration. Neither adjustment changes production contracts or validation rules.

## Reproduce

From `MoveVN-FrontEnd` in PowerShell:

```powershell
npm.cmd run check
npm.cmd run build
npx.cmd playwright test --config playwright.design-system.config.ts
$env:PLAYWRIGHT_CHANNEL = 'chrome'
npx.cmd playwright test --config playwright.design-regression.config.ts
```

The configurations start or reuse a local Vite server on `127.0.0.1:5296`. Chrome must be installed. Test data is isolated under `tests/fixtures`; the inventory is `design-system-routes.json`. Runtime screenshots/traces/reports stay under the ignored `test-results` directory.

Final focused command used after fixing the route failures:

```powershell
npx.cmd playwright test --config playwright.design-system.config.ts --grep 'route /(admin|staff)/moderation retains|responsive families|shared modal|core text|mobile navigation|theme survives|homepage API' --reporter list --output test-results/design-final-check
npx.cmd playwright test --config playwright.design-system.config.ts --grep 'trend chart keeps readable' --reporter list --output test-results/chart-final
```

## Visual review and limits

Inspected desktop homepage/search and authentication captures, light owner analytics, dark mobile authentication and dark mobile analytics. Final captures include the chart and the successful-flow suites also capture calendar, support, report and moderation states. Offscreen bundled images are loaded before full-page visual reference captures.

Route smoke deliberately exercises handled API-unavailable states with sample IDs. It verifies the route shell/error presentation and absence of horizontal document overflow; it does not prove every successful action on every route. Successful core workflows are covered separately by the 210 regression cases. Live production data, actual bank/payment providers, a physical iPhone/Safari session, native mobile and a full external WCAG audit were not exercised. Contrast assertions cover the intended shared text/action token pairs; they are not a blanket accessibility certification.

Build retains existing large-chunk warnings and the dependency's SignalR annotation warning. No bundle/dependency restructuring or API changes were introduced merely to suppress them. Existing ESLint debt remains outside this presentation task.

## Purple palette refinement after user review

Restored the original Tailwind brand scale and the brighter `#6B19FF` accent. Shared primary actions now use a purple/pink gradient (`#6B19FF` → `#8B22F4` → `#B525E2`); the light/dark chart accents and selected navigation surfaces follow the refreshed palette. The gradient endpoints retain white-text contrast above 4.5:1. Six existing contrast and homepage/authentication visual checks passed in desktop-light and mobile-dark; captures are in `test-results/purple-refresh`.

The user's subsequent screenshots clarified that the intended heading treatment is the original purple-to-pink gradient, rather than the experimental blue-violet solid text. Removed that separate text override and restored the original brand lettering. “nguồn thu nhập” and “một luồng” now use the original gradient stops `#7E22CE` → `#7C3AED` → `#D946EF` through the shared `text-gradient` utility. Dark mode uses lighter stops. The gradient is restricted to large bold display text; small text stays solid.

Browser checks passed for both reference pages at 1440, 390 and 320 px in light/dark (12 combinations), checking the actual computed gradient, visible heading text and document overflow. Also verified the solid system-text fallback in forced-colors mode. Captures are in `test-results/reference-purple-headings`; desktop owner-page capture was visually compared with the user's reference. Restart a previously running Vite session if it retains an older generated palette.

A direct comparison against the live reference later found that the user's existing localhost:5173 Vite process still served the experimental `#7A19FF` icon/label utilities despite the corrected source. Restarted only the verified MoveVN Vite listener on port 5173, preserving its localhost-only binding. Browser comparisons then confirmed exact matching icon/label (`#9333EA`), active-menu (`#7E22CE`) and heading-gradient colors between `movevn.top` and `localhost:5173` on both `/for-owners` and `/how-it-works`. Captures are in `test-results/live-purple-match`.
