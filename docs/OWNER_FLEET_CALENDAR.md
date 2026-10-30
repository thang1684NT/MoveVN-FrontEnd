# Owner fleet calendar

Open **Chủ xe → Lịch đội xe** (`/owner/calendar`). This feature belongs to `feature/de180783-owner-operations`, alongside owner support tickets and the planned review-reply feature.

## Workflow

- Week/month navigation, Today, and a custom inclusive date range (maximum 62 days).
- Filter by vehicle name/license plate, vehicle type, and **current** operational state; numbered vehicle pages.
- Timeline combines pending requests, rental bookings, finished trips, preparation intervals, blocked dates and overdue-return warnings. Select a day to inspect exact Vietnam times, then open its booking or vehicle page.
- The existing vehicle page manages blocked dates. The calendar itself is read-only and does not change bookings, availability rules, fees, disputes or wallet balances.
- The timeline scrolls horizontally inside its panel; the vehicle column remains visible. Light/dark and narrow screens are supported.

## Meaning of the data

Summary cards and the left-hand vehicle state describe **the time of the last fetch**, not the historical state for the displayed week/month. Name/type filters affect the summary; state filtering and pagination do not. The response includes its generated timestamp; refresh explicitly to see newer data.

`Available` means currently approved for listing with no applicable current reservation, handover, block or preparation interval. It does not guarantee availability for a whole displayed day or future rental range. Empty cells say **Không có lịch**, and booking still runs its normal availability checks.

`InProgress`/`Returning` indicate an outstanding handover. A past planned return produces **Quá giờ trả** until actual return is confirmed; this is an operational warning, not an automatic violation finding or surcharge. An Approved/DepositPaid/Confirmed booking at its scheduled time is shown as due for handover, not proof the vehicle is physically rented.

All calendar days use Asia/Ho_Chi_Minh (UTC+7), independent of browser timezone. Booking intervals use `[start,end)` so a return at 00:00 does not occupy the next day. Earlier actual check-in history adjusts the rental start. Finished trips use checkout `ActualReturnAt`; older records without it explicitly use the planned time as an estimate. Preparation is 60 minutes; post-trip preparation is **planned** while a trip has not ended. Blocked dates include both the start and end dates.

## API and permissions

`GET /api/owner/calendar`: `fromDate`, `toDate`, `keyword` (maximum 100 characters), `vehicleType` (`Car`/`Motorbike`), `state`, `page` (1-based), `pageSize` (1–50).

The API requires Owner role and derives the owner ID from authentication. Vehicle and booking ownership must both match; a client-supplied owner ID is ignored. Only booking codes/IDs, timing/status and owned vehicle/block information are returned. No customer contact/document information or financial fields are projected.

No database migration or environment changes are needed. **Restart the backend after updating its code** so the new endpoint is available. Backend and web must both use this feature branch.

## Verification

```powershell
# Web: isolated mocks, no production data changes
npm.cmd run check
npm.cmd run build
npx.cmd playwright test --config playwright.owner-calendar.config.ts

# Backend: isolated SQLite + TestServer; alternate artifacts avoid locking a running API
dotnet test tests/MoveVN.Tests/MoveVN.Tests.csproj --artifacts-path "$env:TEMP\movevn-owner-calendar-build" --filter "FullyQualifiedName~OwnerCalendarTests|FullyQualifiedName~OwnerAnalyticsTests"
```

Manual integration: sign in with two distinct owners, verify fleet isolation, compare booking timings with booking detail and blocked dates with vehicle detail, inspect an overdue handover and an actual returned trip, then try week/month/custom filters and open related bookings. Customer-only accounts must be denied access.
