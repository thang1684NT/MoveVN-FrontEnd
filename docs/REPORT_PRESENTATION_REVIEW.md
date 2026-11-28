# Report presentation review

The report pages now separate the main decision view from supporting detail. The existing report services, filters, permissions, calculations and export contracts are retained.

## Main changes

- The business overview highlights four primary metrics, uses a smaller secondary metric strip, and brings the trend chart above the longer financial reference content.
- A compact period toolbar keeps shortcuts visible. Custom dates and grouping are edited in a dialog; Cancel discards the draft, validation happens before Apply, and applied filters remain in the URL.
- The financial summary keeps required deposit, estimated direct payment, net online receipts and recorded platform fees visible. The contract total has its own labeled row. The reconciliation popup retains the full flow explanation, receipts/refunds, escrow, security collateral, vouchers and surcharges.
- Per-booking financial rows show their core amounts without expanding the page. Money details and the booking record open in separate dialogs, preserving the results and pagination underneath.
- Full vehicle rankings, period tables, chart data, snapshot counts, definitions, export options, activity event types and identity/OTP statistics open on demand.
- The booking lifecycle bars are opened from the status chart, avoiding a second full-size panel showing the same statuses. The pending booking list uses the full content width.
- Narrow phones use one column for primary metrics to keep currency values readable. The booking status panel allocates its remaining height to the chart body, keeping the legend inside its border.
- Titles use icons matching the domain. The report routes use normal readable typography rather than the dense operations text overrides. Other operations pages retain their existing typography.
- The report masthead and panels reuse `DashboardMasthead` and `DashboardPanel` from the operations dashboard. `ReportPanel` adapts the shared panel to reporting content with a thin top accent, a tinted icon tile, a dark title and a muted subtitle. Brand, teal, sky and amber accents distinguish report groups; modal sections use the same treatment.
- Primary account/vehicle lists remain on the page with their own search/export controls. Snapshot data remains explicitly identified as current system state, separate from date-filtered reports.
- Export center and system vehicle-detail analytics now use the same masthead, panel accents, icon tiles and readable typography. Export template, schedule and history tabs and their dialogs follow this presentation. Vehicle period, rankings, trend and selected-vehicle detail panels share the report components. The shared analytics module keeps its original owner presentation through a presentation context.

## Financial meaning

Required deposit and planned direct payment are contract amounts. Net online receipts, recorded platform fees and owner-wallet amounts refer to recorded transactions. Security collateral is separate from rent; the platform fee is allocated from the booking amount, not added again. Cancelled/rejected contract values remain reference-only and are excluded from planned totals. These definitions remain available inside the reconciliation popup.

## Validation

The dedicated checks use isolated API fixtures. No test sends real notifications, creates accounts, changes bookings or transfers funds. Screenshots contain synthetic data.

```powershell
npx playwright test --config playwright.report-presentation.config.ts
npm run check
npm run i18n:check
npm run build
```

The tests cover Admin/Staff, Vietnamese/English, light/dark surfaces, phone/tablet/desktop widths, popup focus and Escape behavior, period validation/cancellation, financial distinctions, record lookups, pagination, export filters and missing/error data. Browser coverage is installed Chrome and Playwright WebKit; this is not a physical iPhone Safari run.

Verified on 2026-11-29:

- 98/98 dedicated browser checks passed again after applying the operations dashboard components to report pages and dialogs. The latest run is stored in `test-results/report-redesign/dashboard-style/`.
- After the final narrow-screen and chart-height adjustments, 32/32 affected browser checks passed again. These include checks that the primary revenue fits on one line at 320px and that the status chart and legend stay inside their panel.
- TypeScript, production Vite build, locale-key checks (10,097 keys per language) and `git diff --check` passed.
- Scoped ESLint reported no errors and two existing `react-hooks/exhaustive-deps` warnings in the report-loading effects. The build retains its existing large-chunk advisory.
- Reviewed desktop, narrow phone, dark theme, booking record popup and reconciliation screenshots. Preview images are in `test-results/report-redesign/previews/` (ignored test artifacts).

Report styling is scoped to report pages and dialogs through `reportPresentation.css`. It uses the operations dashboard surface and color tokens so light and dark themes share the same structure. The optional `tone` property added to `DashboardPanel` leaves existing dashboard callers at their current defaults.

The extended suite (`playwright.report-extended.config.ts`) covers 38 Chrome/WebKit scenarios for export/template/schedule/history actions, vehicle selection and filtered Excel exports, plus owner analytics regression coverage. All scenarios passed: 36 in the main run and the two export-navigation cases after updating the old test to use the current money tab and accessible combobox. Fixtures pin the UI language and isolate SignalR negotiation. Desktop and phone previews are captured with synthetic data in the ignored test artifacts directory.
