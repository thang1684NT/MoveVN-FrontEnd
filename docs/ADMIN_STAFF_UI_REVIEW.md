# Admin/staff detail design review

Reference: the user's “Báo cáo vi phạm của tôi” screenshot and the existing violations list/detail components. Preserve the restored original purple icon/text palette and purple/pink action gradients.

Scope: admin and staff only, including their shared booking, moderation, verification, finance, reporting, dispute, support and configuration views. Customer/owner refinements are the next user-approved phase and are deferred. Existing API calls, permissions, finance calculations, query/filter behavior and drafts must remain intact.

## Review groups

1. Shared operations header, domain context, filter panels, table panels, controls and dialogs.
2. Home/overview dashboards, users and user details/history/ratings/sessions.
3. Vehicle moderation lists/details, documents, listings, owner vehicles and identity verification dialogs.
4. Booking detail/check-in/check-out, dispute records, evidence and confirmation actions.
5. Support queue/detail/conversation, quality queue/policies/report, assignments and resolution forms.
6. Finance overview, wallets/ledger/details, withdrawals and approval confirmations.
7. Catalog, vehicle variants/features/license classes, areas/regions/pricing/fees and edit dialogs.
8. Promotions, banners, CMS list/editor/preview, broadcast/history, system/AI configuration and audit/auth logs.
9. Statistics/report explorers, record detail panels, exports/templates/schedules and history.

For each group review its populated state, loading/error/empty states, filters/actions, deep details and dialogs. Verify responsive layout, light/dark mode, keyboard focus and role separation with isolated browser fixtures. Record concrete final coverage and remaining limits here before handing back to the user.

The source hash snapshot in the ignored `test-results/admin-staff-baseline.json` distinguishes changes made in this phase from the earlier uncommitted whole-web work.

## Implemented

- Added an admin/staff operations scope in `MainLayout`. Shared dashboard headers, panels, cards, buttons and portal dialogs use the violations reference only within that scope. Customer/owner page modules were not edited in this phase.
- Applied the pale purple hero, domain eyebrow/icon, subdued watermark, readable title/description and divided topic footer to custom administration headers, including user history, vehicle records and CMS editing. Kept the original bright purple palette.
- Separated search/filter panels from list panels across vehicle catalogs, users, pricing, promotions, banners, booking and support queues. Standardized filter headings, labels, control sizes and panel spacing.
- Reviewed account details, sessions/history, ratings/bookings, vehicle information, document verification, evidence/history, booking/inspection sections, support conversation/quality, wallet/withdrawal details and report explorers. Preserved role-based actions and existing query/filter behavior.
- Added unique label/control associations to repeated form fields, keyboard selection to dropdowns, names for icon controls, bounded table scrolling and readable table rows. Forms keep their existing validation, drafts and save payloads.
- Added focus boundaries, Escape handling and focus restoration to verification, cavet and history dialogs. Image previews also have named controls and a keyboard boundary. Destructive admin/staff confirmations use the danger variant rather than inheriting a purple primary gradient.
- Fixed the mobile dispute drawer's viewport dimensions and scroll boundary. An absolutely positioned screen-reader label in a wide table was escaping its scroll container and expanding the mobile layout viewport. The table now establishes its own containing block; the drawer is rendered in a body portal with a bounded viewport. No settlement rules or dispute API payloads changed.

## Coverage and validation

| Area | Review coverage |
| --- | --- |
| Administration shell and route states | 95 admin/staff route patterns; 190 API-unavailable layout checks across desktop/light and phone/dark |
| Catalog and pricing | Populated lists, separate filters, ten creation editors, label focus, dropdown keyboard selection, unchanged brand save payload |
| Users and identity | Admin/staff user details, deletion confirmation cancellation, GPLX/CCCD details, focus restoration |
| Vehicles | Admin/staff detail groups, empty evidence, populated registration document/cavet and history dialogs |
| Content management | Banner/promotion empty lists and creation dialogs; CMS list, creation editor, labels and spacing |
| Finance and traceability | Summary/detail filter consistency, wallet/withdrawal deep links, audit before/after values, contract history timestamps |
| Support and disputes | Quality queue/report/policies, staff scope, recovery/draft behavior, traffic-fine evidence and review/receipt workflows |
| Reports and other roles | Export/template/schedule/history regression, owner analytics/calendar/support, review replies, profiles, booking pricing and inspection flows |

Completed automated runs:

- `playwright.design-system.config.ts`, admin/staff route subset: **190 passed** (API error states).
- `playwright.operations.config.ts`: **94 passed** (populated/empty states, details, dialogs and business UI regressions).
- `playwright.design-regression.config.ts`: **210 passed** (shared/customer/owner regression).
- Final targeted checks after spacing and destructive-button polish: **6 passed**.
- Production build and TypeScript check passed. Existing bundle-size and SignalR annotation notices remain.
- Repository lint remains at its previous baseline of **107 errors / 33 warnings**; no additional lint findings from this phase. New operations components and modified shared controls are lint-clean.
- `git diff --check` is clean. A source-hash comparison confirms no customer/owner page files or pre-existing API/type/service `.ts` modules were changed by this phase.

Selected screenshot artifacts are in the ignored `test-results/operations-deep-final`, `test-results/operations-verified` and `test-results/operations-final-polish` directories. The test fixtures are isolated; they do not submit real financial, moderation or account changes. Older fixture responses were updated for the existing finance alerts and sponsor-statement endpoints so regression checks exercise the current API shapes.

Limits: browser verification used Chrome desktop and phone emulation with mocked APIs. It does not certify native iOS Safari behavior or a live backend deployment. Customer/owner visual redesign, mobile application work and git publishing remain outside this completed UI phase.

## Admin/staff sidebar refinement

- Navigation now follows four work areas: overview, operations/support, data management, and content/system. Staff only sees the groups and destinations already available to that role.
- Category icons use soft colored backgrounds; the selected section and child page use the existing purple accent. Section headings replace the repeated dividers between individual groups.
- Desktop collapse keeps named icon links. Expanded groups have separate navigation links and keyboard-accessible disclosure buttons. Mobile links close the drawer; deep links automatically reveal their section.
- The repeated admin/staff JSX was replaced with a shared renderer and typed navigation configuration. Existing report query parameters and every menu destination are retained. Owner/customer navigation retains its existing rendering.
- Verification: four dedicated sidebar browser checks passed in desktop/light and phone/dark views. The broader operations run passed 97 of 98 checks; the remaining audit-to-booking check initially exceeded its five-second page-content wait while the production build was running, then passed in an isolated rerun without application changes. The two existing owner mobile navigation/focus checks also passed. TypeScript, scoped ESLint, production build and whitespace checks passed.
- Sidebar screenshots: `test-results/sidebar-review`. Other regression artifacts: `test-results/sidebar-operations-regression`, `test-results/sidebar-audit-recheck`, and `test-results/sidebar-owner-regression`.
