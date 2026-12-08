# Dispute detail popup refresh

The dispute record used many nested cards, colored accordion headings and repeated metadata. The popup now groups the case identity in one header, keeps progress compact and separates the record from the handling controls with a consistent two-column layout.

[Open the screenshot review](dispute-ui-preview/redesign.html) for the desktop record, Admin reception, compensation and mobile layouts.

## References

- [Aivia support ticket dashboard, Semusim Team](https://dribbble.com/shots/26990881-Aivia-AI-Customer-Support-Dashboard-Ticket-Page): quiet surfaces, restrained status labels and a clear separation between the case record and actions.
- [Linear](https://linear.app/features): case identity, compact properties and a readable content hierarchy.

These references informed the layout. The implementation uses the existing MoveVN purple identity, Be Vietnam Pro typeface, shared controls and light/dark tokens.

## Implemented

- The fixed header groups the issue type, dispute number, booking code and current status; refresh and close have consistent controls.
- A fixed navigation row links to the record, inspection photos and handling, with a visible selected location. On small screens these links scroll the appropriate section into view without hiding the header.
- A compact progress summary puts the next action, responsible handler and deadline together. Current evidence requests, handoff reasons and party confirmations remain visible when applicable.
- Customer and owner identities use initials derived from the actual names. The description and creation time are grouped in the case record.
- Neutral panel headings replace the colored gradients. Contract, inspection, proposal, response and history panels share a consistent hierarchy.
- The reception callout explains the locked controls. Successful reception has a small indicator; the actual Staff/Admin permission checks are preserved.
- Compensation uses lighter dividers, aligned percentage inputs, two calculated amounts and a full-width decision action.
- Traffic fine details and moderation live in the handling column, which is also the destination of the handling navigation link.
- Initial evidence opens the existing image viewer for enlargement.
- Mobile uses a single column, fixed navigation and 44 px control targets. Reduced motion is respected.

## Scope

The changes apply to the shared detail popup for Admin, Staff, Customer and Owner. The list, API contracts, backend permissions and compensation calculations retain their existing behavior. No new dependencies or migrations are required.

## Validation

- The complete Playwright dispute, traffic-fine and booking-step suite passed **86/86** scenarios on desktop/light and mobile/dark profiles, using isolated API fixtures.
- Narrow-screen navigation was checked at **320px**, including reaching inspection/handling sections, keeping header controls visible, respecting reception locks and returning from the evidence image viewer.
- A separate English 320px check passed in both light and dark themes with no horizontal overflow in the dialog, navigation or content.
- Production build, application/test TypeScript checks and Vietnamese/English translation parity passed.
- ESLint reported no errors in the changed components/page/test; the two existing Fast Refresh export warnings in `TrafficFinePanel` remain.
- Screenshots in the review gallery are taken from the implemented interface with isolated fixture data. No live case moderation or financial actions were performed.
