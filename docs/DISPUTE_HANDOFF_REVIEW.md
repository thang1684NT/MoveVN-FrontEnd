# Dispute handling and Admin handoff

Staff previously used the resolution field to escalate a dispute, and could submit without a handoff reason. Admin had to expand the audit history to understand the referral. Failed decision submissions reloaded the entire editor, discarding the draft.

## Resulting workflow

- New staff cases show a clear **Start handling** action before the decision editor. The summary explains the current stage, responsible handler, deadline and pending party confirmations.
- Staff uses a separate expandable handoff form, including traffic fine cases. A nonblank reason is required, and the form explains that Admin and both parties receive it. Existing decisions and financial fields are not included in the escalation payload.
- Admin sees the handoff reason, author and time at the top of the case. Cases escalated automatically due to overdue responses have a distinct explanation. Older cases without a reason have an explicit fallback.
- The queue includes an **Awaiting Admin review** shortcut and honors the existing `status` query parameter. The responsible column shows Admin after referral, including while Admin requests more evidence.
- The assigned staff requirement for escalation matches the existing API restriction. Other staff members see who is responsible instead of an action that returns forbidden.
- Failed submissions retain the handoff reason or decision/compensation draft. The latest case is fetched without reinitializing the form, so the user can review the current state and explicitly retry with its updated timestamp.
- Loading details opens the drawer immediately. Closing it invalidates late responses. Mutations disable dismissal while they are pending; keyboard focus remains inside the drawer when an action disappears after completion.
- Queue refresh after a mutation preserves the table and returns to a valid page when the last filtered record leaves that page.

The backend now requires a nonblank escalation reason for staff as well as case participants. The endpoint and request shape remain the same. No database migration is needed.

## Coordinated handling

- Each case has one assigned staff member. Other staff can read the record; the API rejects their reception, evidence requests, decisions and escalation. Traffic fine moderation follows the same restriction. Simultaneous claims use the existing database concurrency token.
- Admin must explicitly receive a case using the existing investigation endpoint before entering a decision, compensation allocation, evidence request or closure. This also applies to traffic fine moderation. Escalation and `AdminManaged` alone do not count as reception; the existing investigation audit must belong to the acting Admin. Failed reception keeps the editor locked, while successful reception persists across reloads and evidence responses. The original staff assignment and pending evidence requests are preserved.
- Evidence responses count only for the current request. The progress summary names the missing party and marks the responses already received. Staff waits for all requested responses before deciding; Admin can decide with the available evidence and record the basis of the decision.
- Customers and owners see their next action, including whether the current evidence request applies to them, whether they have already responded, and whose confirmation is still pending. Staff decisions still require both parties to accept before the existing settlement rules run.
- Decision forms validate whole VND amounts, compensation limits, every adjusted fee, payment adjustment notes and the decision text before making a request. Field errors identify what needs correction.
- Notifications for assigned cases go to the responsible staff member or the Admin team. The original staff member receives takeover and Admin outcome updates. New unassigned cases remain visible to the triage teams. Overdue notices include the correct destination for each role.
- Incoming dispute/traffic fine notifications refresh the matching open record and queue without resetting drafts. A manual refresh is also available. Failure to deliver a notification is logged without turning a saved decision into a failed submission.

```mermaid
flowchart TD
    A[Customer or owner opens case] --> B[Staff receives case]
    B --> C{Need more evidence?}
    C -->|Yes| D[Request customer, owner or both]
    D --> E[Track responses for this request]
    E -->|All requested parties responded| B
    C -->|Enough information| F[Staff records decision]
    F --> G[Both parties accept]
    G --> H{External settlement remains?}
    H -->|Yes| I[Both parties confirm payment and receipt]
    H -->|No| J[Complete case without moving platform funds]
    I --> J
    B -->|Escalation| K[Admin receives case]
    F -->|Participant disputes decision| K
    K --> Q[Admin requests additional evidence]
    Q --> R[Requested parties respond]
    R --> K
    K --> L[Admin records decision]
    L --> G
```

## Validation

- Browser coverage: **84 scenarios verified** across desktop and phone profiles. The full run passed 80; four remaining cases passed with one worker after correcting a test field label and recovering two closed browser sessions. Coverage includes every role, explicit Staff/Admin reception, failed reception, persistent actor-specific Admin reception, compensation allocation, documents/photos, current evidence rounds, response/decision/settlement sequencing, recovery and traffic fines.
- Backend: **234 passed, 1 skipped**, covering the complete dispute/traffic-fine subset. Tests exercise assignment permissions, simultaneous claims, evidence rounds, routed notifications, mandatory Admin reception, original staff traceability, idempotent reception and notification delivery failures. The PostgreSQL dispute/return concurrency integration test was skipped; the in-memory concurrency and workflow tests passed.
- Production frontend build and TypeScript validation passed.
- Vietnamese/English translation parity passed.
- ESLint passed for the new components, workflow helper, page, test and configuration. The traffic fine component retains its two existing Fast Refresh export warnings.

Browser checks use isolated API fixtures and Chrome desktop/light and phone/dark profiles. They exercise staff reception and decisions, staff-to-Admin handoff, Admin decisions/evidence requests, recovery without losing drafts, duplicate-submission prevention, keyboard dismissal, pagination, status links, customer escalation and the traffic fine workflow. They do not perform live moderation or financial changes.

Run the browser suite with `npx playwright test --config=playwright.dispute-workflow.config.ts`. Screenshots and traces are written to `test-results/dispute-workflow`.
