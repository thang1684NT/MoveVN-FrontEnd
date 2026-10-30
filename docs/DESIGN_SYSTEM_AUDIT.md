# MoveVN web redesign — audit and implementation scope

User brief: Modern Minimalism + Premium Mobility + professional, data-led operations UI. Preserve the approved compact mobile-style MoveVN wordmark. Native React Native mobile is outside this web redesign; mobile web is included.

## Existing architecture (inspected before redesign)

- React 18, TypeScript, Vite 6, React Router 7 with lazy route modules.
- Tailwind 3, CSS variables in `src/styles/index.css`, class-based light/dark mode. No new UI framework is needed.
- Zustand owns auth, active role, presence, notifications and other feature state. Route guards and API clients stay intact.
- PublicLayout wraps marketplace and public profile routes; AuthLayout wraps authentication; MainLayout wraps customer, owner, staff and admin operations.
- Shared DashboardHeader, StatCard, SectionPanel, StatusBadge, Button, forms, pagination, skeletons, toast and modal already exist. Many screens also use local tables/cards and direct Tailwind utilities.
- Reports and owner analytics use custom SVG charts and keyboard/pointer interaction helpers. Preserve actual API data, metric definitions, filters and units.
- Domain modules include vehicle discovery/listings, booking/inspection/contracts/payment, wallet/withdrawals, promotions/vouchers, verification, CMS, chat, notifications, support/SLA, violations/disputes, analytics/report exports and system/AI configuration.

## Findings

1. Tailwind `font-sans` chooses Quicksand while root CSS chooses Be Vietnam Pro; both fonts load twice.
2. Dashboard page titles truncate and use decorative text gradients. KPI cards use unrelated accent stripes and colored prose.
3. Sidebar truncates long destinations, has repeated group markup, and the header's mobile menu has no opening action.
4. Themes are component-local; portal dialogs/toasts may fall outside the themed subtree. Dark styles include decorative glow/brightness overrides and overlapping compatibility rules.
5. Numerous local gradients, oversized shadows and arbitrary text sizes make pages visually inconsistent.
6. Tables/filters have separate styling, and mobile behavior needs verification beyond hiding page overflow.
7. Shared modal lacks keyboard focus containment, Escape support and return-focus behavior.

## Implementation sequence

1. Unify existing tokens, typography, colors, charts, motion, form and surface geometry.
2. Standardize shared controls, feedback, dashboard headers/KPIs/panels and pagination.
3. Add functioning mobile navigation and a consistent operations shell, keeping every existing permission and destination.
4. Apply the same presentation vocabulary to public discovery/detail/auth, all customer/account flows and all owner/admin/staff modules.
5. Verify core successful flows with isolated API fixtures, all route families, light/dark and the requested viewport matrix. Record actual checks and limits in the final verification report.

## Baseline verification

Before redesign, `npm run lint` reports **107 errors and 33 warnings**. Existing issues include explicit `any`, unused imports/state and hook warnings across business modules. Track new findings separately; do not change business behavior merely to eliminate baseline lint.

Previous logo work is uncommitted on the starting branch and belongs to this authorized redesign. Keep its source artwork and approved sizes. Backend, database, API contracts, route guards and financial calculations are not part of the presentation changes.

Route inventory and final coverage are maintained in `DESIGN_SYSTEM_ROUTE_COVERAGE.md`; visual tokens/components and executed checks are documented with the implementation.
