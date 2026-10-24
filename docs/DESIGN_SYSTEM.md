# MoveVN web design system

Direction: modern minimalism, premium mobility, professional operations screens. The existing purple identity and compact mobile wordmark remain the visual anchors. This system applies to responsive web, not the React Native app.

## Foundation

`src/styles/tokens.css` is the source of truth. Tailwind maps semantic utilities onto RGB channels so opacity modifiers work in both themes. `index.css` contains the base rules and component recipes, not a second palette. The former overlapping dark/light compatibility overrides have been removed.

| Role | Light | Dark |
| --- | --- | --- |
| Canvas | `#F8FAFC` | `#0B1220` |
| Card/dialog | `#FFFFFF` | `#121B2B` |
| Secondary surface | `#F1F5F9` | `#172234` |
| Primary text | `#0F172A` | `#F8FAFC` |
| Secondary text | `#475569` | `#CBD5E1` |
| Muted text | `#64748B` | `#94A3B8` |
| Border | `#E2E8F0` | `#334155` |
| Brand text | Original brand scale, primary `#9333EA` | `#C084FC` |
| Primary chart series | `#6B19FF` | `#C084FC` |
| Primary action | Fresh purple gradient `#6B19FF` → `#8B22F4` → `#B525E2`, white text | Same gradient and white text |
| Action hover | `#590DE5` → `#791CE0` → `#A51CD1` | Same gradient |

The user requested the previous brighter purple identity after reviewing the initial redesign. The original Tailwind brand scale is restored; primary actions use a vivid purple/pink gradient with readable white text. Brand accents are for navigation, primary actions and selected chart series. Success, warning, danger and info have separate foreground/surface/border tokens; use the full combination for readable badges and alerts. Do not infer a financial outcome from decorative color.

The user's screenshot clarified that large highlighted phrases should retain their original purple-to-pink gradient. Use `text-gradient` on large bold heading phrases (such as “nguồn thu nhập” and “một luồng”): `#7E22CE` → `#7C3AED` → `#D946EF`, with lighter stops in dark mode. Small links, labels and icons use the original brand scale; the experimental blue-violet text override has been removed. In forced-colors mode the heading becomes solid system text. Keep small text solid to preserve its contrast.

### Typography and geometry

- Be Vietnam Pro, loaded once in `index.html`, weights 400/500/600/700. The system fallback applies if the font host is unavailable.
- Body 15 px, supporting text 14 px, captions 13 px. Body line height 1.6, paragraphs 1.7.
- Marketing display 56 px desktop / 36 px phone. Operations page headings 30 px desktop / 24 px phone. Card headings 18 px. KPI values 28–32 px with tabular numerals.
- Spacing follows 4 px steps: 4/8/12/16/20/24/32/40/48/64/80.
- Controls 8 px radius; cards 12 px; dialogs 16 px. Default mobile button targets are 44 px. Quiet borders and small shadows replace colored glows.
- Expanded sidebar 256 px, collapsed 72 px, header 64 px. The content column uses `min-w-0` and a maximum width of 1440 px.

## Shared components and recipes

| Use | Component / recipe |
| --- | --- |
| Branding | `BrandLogo`: preserves source artwork, accessible image name, separate light/dark artwork |
| Main actions | `Button`, `ui-primary`: vivid purple gradient primary, quiet secondary/outline/ghost, semantic destructive actions |
| Forms | `FormField`, `Input`, `PasswordField`, `ui-control`: generated IDs, labels, helper/error association and focus styles |
| Page hierarchy | `DashboardHeader`, `ui-page-heading`: wrapping title/description and action group |
| KPI / content | `StatCard`, `SectionPanel`, `Card`, `ui-card` |
| Status and feedback | Existing `StatusBadge`, `Badge`, `Alert`, `EmptyState`, skeletons and toasts, using semantic surfaces |
| Tables | `ui-table-shell` or a bounded `overflow-x-auto` wrapper; tabular numbers; currency columns right aligned |
| Numbered pages | `Pagination`, `BookingPagination`, active page indicated with `aria-current` |
| Dialogs | `Modal` and `useDialogFocus`: named dialog, focus boundary, Escape and return focus |
| Theme | `useTheme`: existing `theme` storage key, synchronized document root and cross-tab updates |

Use surface/text/border utilities in new code (`bg-surface-card`, `text-text-secondary`, `border-ui-border`). Retained domain-specific classes now reference the same tokens. Explicit white text is retained over dark images and solid actions; it must not be converted to theme-dependent body text.

Do not hide document overflow to repair a wide child. Wrap wide tables, let filter/action groups wrap, and move fixed multi-column grids to a sufficiently wide breakpoint. Calendar rows scroll horizontally on phones; the identity column becomes sticky from the `sm` breakpoint to avoid covering day buttons.

## Public and authentication experience

- The homepage focuses on finding a vehicle: one primary search action, a quieter process link and a secondary promotion link. Existing rental dates, location dependencies and navigation parameters remain intact.
- Destination tiles use text and location icons rather than unrelated remote photos. Feature illustrations are compact. Service imagery reuses bundled assets.
- Featured vehicles use the same real-data `VehicleCard` as discovery. Missing results render an explicit empty/error state. Removed fallback cars, fabricated prices, fabricated ratings and fallback city names.
- Authentication uses a neutral split layout with the existing vehicle illustration on desktop. Phones get the complete form without a fixed-height clipped card. Theme switching is available on authentication pages.
- Approved wordmark sizes stay compact: public navigation 136/160 px, authenticated header 108–160 px, authentication 184–200 px.

## Operations and data visualization

- Page titles use solid text and retain long names. KPI cards use neutral surfaces and tabular values; status is communicated by labels as well as color.
- Filter behavior is preserved: explicit Apply stays explicit; existing immediate filters stay immediate. URL parameters, pagination resets and date bounds are unchanged.
- Owner and statistical report charts share semantic primary/grid/label colors. `chartScale` gives count metrics integer ticks, while preserving negative money values and honest scale bounds.
- Keyboard/pointer chart interaction and metric labels are retained. Both trend charts offer an expandable table with the actual values for every period.
- Shared dialogs and the new mobile navigation drawer trap focus, close on Escape, restore the trigger and lock background scrolling. The drawer makes the underlying shell inert. Sidebar navigation and expansion buttons are siblings rather than nested interactive controls.
- Motion honors `prefers-reduced-motion`; the homepage slideshow also has a pause/resume control and pauses when a slide is selected.

## Scope boundaries

No backend, database migrations, API endpoints/contracts, route guard rules, permission checks, financial formulas or React Native files are changed. API load failures on favorites and vehicle moderation now show recoverable error states. These are presentation/error-state changes; successful requests and business actions keep their existing contracts.

The deferred vehicle-availability subscription feature is not implemented here. No package dependencies were added. Route coverage and actual executed verification are recorded in the companion coverage and verification documents.
