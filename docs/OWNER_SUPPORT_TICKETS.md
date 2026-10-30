# Owner support tickets on web

## Scope

- Owner navigation: **Hỗ trợ** → `/owner/support-tickets`.
- Create a request, filter/search personal requests, numbered pagination, and read/reply at `/owner/support-tickets/:id`.
- Customer routes retain the same workflow through shared end-user pages.
- Requests belong to the authenticated **account**. Switching Customer/Owner does not create a second identity or a separate inbox. The server filters `/my` by the account ID.
- Owner and customer booking details offer **Yêu cầu hỗ trợ booking**. The create page fetches the booking and checks the participant for the current role before submitting its ID. The API independently enforces participation.
- The existing API reuses an open ticket for the same booking/reporter and appends the message. General requests do not have that deduplication contract.
- Up to three JPG/PNG/WebP attachments, 5 MB per image. Successfully uploaded images survive a partial upload failure. Empty/unsupported/oversized files are rejected before uploading.
- Replies and status refresh every 20 seconds while the detail page is visible. Refresh does not clear the reply draft. Closed/resolved requests cannot receive replies; the existing satisfaction form is available when allowed by the API.
- Old customer ticket URLs in notifications and assistant handoff links are adapted to the current route role, then active role. Staff/Admin still use management routes.
- Staff screens refer to the **requester**, covering owners and customers.

## Authorization and implementation

No API, database, package, or environment changes are required. The current server already authorizes Customer/Owner creation and personal listing; detail/replies require ownership or Staff/Admin privileges. End users cannot change assignment/status.

UI role checks select the interface; they do not replace server authorization. The detail UI also rejects mismatched `userId` responses. Requests are cancelled on filter changes and unmount; pages reset on account, audience, or ticket changes. Create/reply lock while submitting and retain drafts on errors. Mutations are never automatically retried.

Shared pages:

- `src/features/supportTickets/UserSupportTicketListPage.tsx`
- `src/features/supportTickets/UserSupportTicketDetailPage.tsx`
- `src/features/supportTickets/supportTicketNavigation.ts`

## Verification

Automated UI tests use mocked APIs and isolated browser authentication; they do not create production tickets or upload real files.

```powershell
npm.cmd run check
npm.cmd run build
npx.cmd playwright test --config playwright.owner-support.config.ts
```

The dedicated Playwright configuration runs both the new owner-support tests and existing support-quality regression tests on an isolated web dev server (desktop and narrow screen).

Manual integration check using test accounts:

1. Sign in as an Owner (including an account without Customer role). Open **Hỗ trợ**, create a general request with an image, and confirm it appears in the personal inbox.
2. From an owned booking, choose **Yêu cầu hỗ trợ booking**. Check the verified booking code, submit, and confirm the ticket's booking link. Submit additional details for the same booking while its request is open; it should reuse the existing request.
3. As Staff/Admin, open the request, reply, and mark it resolved. As Owner, wait for refresh or click **Làm mới**, open the notification, and submit a satisfaction rating once.
4. Confirm another account cannot read or reply to the ticket, Customer-only accounts cannot enter owner routes, and an unrelated booking ID cannot be submitted.
5. Check desktop/narrow screens and light/dark themes. General create/reply attachment checks should still work on customer and staff pages.

No automatic wallet, refund, booking status, or dispute actions are performed by this interface.
