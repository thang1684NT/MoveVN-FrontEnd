# Responsive layout review

Date: 2026-11-28

## Changes

- Account overview: verification cards use two columns until sufficient desktop space is available. Icons, labels and status badges wrap within their own cards. Long profile values and the PIN status can wrap without extending the page.
- Shared account header: reserve sidebar width from the tablet breakpoint, show the wallet balance when there is room, and constrain long account values.
- Homepage search: allow grid tracks and native date inputs to shrink; stack location selectors on narrow phones. Mobile search controls use 16px text to avoid Safari's small-input focus zoom.
- Public navigation: use a viewport-height modal drawer with a separately scrolling navigation area, accessible footer actions, safe-area padding, background scroll locking, keyboard focus containment and Escape/close support. Close it when switching to desktop navigation.
- Shared dialog focus handling: explicitly traverse visible focusable controls so WebKit does not move focus into browser chrome while tabbing through a drawer.

The original account overview reproduced 182px of horizontal overflow at 640px and 10px at 768px with the isolated English fixture. No root-level overflow clipping was added to conceal layout errors.

## Verification scope

`playwright.responsive.config.ts` runs the dedicated responsive suite in installed Chrome and Playwright WebKit, with isolated API and SignalR fixtures.

Final results: **112/112 responsive checks passed**. The 12 public-menu cases were also rerun with an additional assertion that opening login retains focus inside the login dialog; all passed. All four dark-surface cases passed again after adding an explicit wait for the account cards before capturing their screenshots. **12/12 selected existing navigation/dialog regressions passed** in desktop-light and mobile-dark configurations. TypeScript and the production build completed successfully.

Coverage includes:

- Account overview: 320, 390, 640, 768, 1024, 1280 and 1440px; Customer and Admin; Vietnamese and English.
- Homepage search: 320, 390, 640, 768, 1024 and 1440px; date input containment, mobile font size and the resulting search URL, including UTC date conversion.
- Public menu: 320×380, 390×844 and 1024×600; footer visibility, body scroll lock, repeated Tab traversal, Escape and trigger focus restoration, login navigation and login dialog focus.
- Signed-in public header: desktop resize, menu cleanup and header column overlap.
- Verification details, profile, wallet and password forms: 320, 768 and 1024px.
- Light and dark surfaces; visual review of account cards, mobile search and navigation screenshots.

Run the dedicated checks with:

```powershell
npx playwright test --config playwright.responsive.config.ts
npm run build
```

Screenshots and traces are written to the ignored `test-results/responsive-layout/` directory. WebKit on Windows exercises browser-engine layout; it does not reproduce the complete iPhone Safari interface or its native date picker. A physical iPhone check remains useful before release.

## Existing check limitations

Additional checks from the existing design-system and operations suites were run for shared navigation and dialog behavior. Those suites need `locale: "vi-VN"` because their selectors assume Vietnamese.

Three broader existing checks have expectations outside this change: the theme transition test expects a theme button inside/alongside the current login modal; the brand dropdown test uses End although the existing dropdown implements ArrowUp/ArrowDown; the vehicle history test searches for a `Log (0)` button that is absent from the current screen. These were not counted as passing responsive checks or changed as part of this layout fix.

The initial scoped lint has no errors; the existing HomePage effect dependency warning (`t`) remains. In the expanded scope, `VehicleDetailPage.tsx` has 11 existing lint errors (unused code and explicit `any`). Linting the original HEAD version and the edited version produced identical findings, with no new findings. Existing dependency warnings also remain in `VehicleModerationPage.tsx`. The production build reports existing bundle-size and SignalR annotation warnings.

## Expanded site review

The route inventory was reconciled with the current router: **186 entries**, including redirects and the fallback. It now includes notifications, availability alerts, booking tracking/playback, voucher history, staff posts, dashboard analytics and SMTP accounts.

Additional fixes:

| Screen | Reproduced issue | Repair |
| --- | --- | --- |
| AI configuration | English header actions extended the 320px page by 88px | Bound and wrap action groups in the shared operations heading |
| Admin/Staff vehicle moderation | Approval/rejection actions extended the phone/tablet layout | Allow the action group to shrink and wrap |
| Vehicle moderation loading | Loading placeholders temporarily widened the 320px page | Constrain skeleton columns and wrap placeholder actions |
| Admin/Staff user details | A long valid email widened the 320px page by 115px | Use explicit responsive grid tracks, shrinkable columns and wrapping identity text |
| Public vehicle details | Price/calendar minimum widths widened the 320px page; the English calendar legend also overflowed | Constrain columns, wrap the price and legend, and size day buttons to their grid cells |

Validation:

- The route sweep covers English at 320/768/1024px and Vietnamese at 390px, including a first available create action/form. The 372-case run passed 371 cases and exposed the moderation loading state. After that fix, all 26 affected vehicle/AI route-language checks passed on rerun.
- An exploratory populated-data sweep exercised **54 UI scenarios** plus one bank-data check, using fixtures from the existing suites. It covered finance, wallets, withdrawals, account management, vehicle moderation/catalog forms, reports, owner analytics/calendar, booking states, support, favorites, public profiles/vehicle details and chat. All 55 checks passed; UI checks used 320/640/768/1024px and both languages (chat used Vietnamese).
- The new permanent `responsive-content.spec.ts` passed all **60** initial content checks in Chrome/WebKit. The six added loading checks and all 24 moderation action checks passed together after the final loading fix. These checks preserve the selected calendar days and verify that opening/canceling rejection never sends a business mutation.
- Reviewed screenshots of narrow user profiles, moderation actions and selected rental dates in WebKit. These are browser-engine checks, not a physical iPhone run.

Run the expanded sweep with:

```powershell
npx playwright test --config playwright.responsive-sweep.config.ts
npx playwright test --config playwright.responsive.config.ts responsive-content.spec.ts
```

The older vehicle pricing test also reaches a voucher assertion expecting `totalAmount` in the request, which the current request does not contain. Its price assertions before that point passed. No pricing formulas or voucher request fields were changed in this layout fix; this older contract assertion was not counted as passing.
