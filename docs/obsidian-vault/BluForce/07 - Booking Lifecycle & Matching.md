---
title: Booking Lifecycle & Matching
tags: [bluforce, booking, state-machine, matching]
---

# 07 — Booking Lifecycle & Matching

Back to [[00 - Index (Read First)]] · Money side: [[08 - Money, Pricing & Payments]] · Code: `packages/shared/src/booking.ts`, `apps/api/src/services/BookingService.ts`, `MatchingService.ts`

## State machine
```
REQUESTED → MATCHING → ACCEPTED → EN_ROUTE → ARRIVED → IN_PROGRESS ⇄ EXTRA_WORK_PENDING
                │          │                              │
                │          └→ RESCHEDULE_REQUESTED ↺       └→ AWAITING_CONFIRMATION → COMPLETED → PAID
                └→ EXPIRED (no pro in 5 offers → full refund)
any active state → CANCELLED | DISPUTED
```
- Terminal: `PAID`, `CANCELLED`, `EXPIRED`.
- Allowed transitions + who may trigger them (customer / pro / admin / system) live in the `TRANSITIONS` table, wrapped by `BookingStateMachine` (`can`, `assert`, `allowedNext`, `isTerminal`, `customerCanCancel`). Admin may force non-terminal moves.
- **Every status change** goes through the SQL function `transition_booking` — a compare-and-set that also writes `booking_events`, so simultaneous taps can't corrupt a booking.
- Never hard-code status strings or transitions elsewhere; import from `@bluforce/shared`.

## Matching
- Offers go to **one pro at a time**: nearest, best-rated, in the service area, offering that service.
- Each offer has a **60-second window**; up to **5 pros**.
- A scheduler expires offers every **5 seconds**.
- No pro accepts → `EXPIRED` → full refund, promo/credits released.

## Start code
Customer sees a random **4-digit code**; the pro must enter it to start the job — proves they're on site.

## Extra work
Pro proposes (`extra_work_requests`) → customer approves in-app → a **separate charge** is created.

## Reschedule
`reschedule_requests` table; `RESCHEDULE_REQUESTED` is a loop state off `ACCEPTED`. Customer screen: G2 with `?reschedule=<bookingId>` (→ I18).

## Completion
Customer confirms (or **auto-confirms after 24 h**) → `SettlementService` writes ledger entries → earnings available immediately. Pros cash out from the app (**min ₱500**); finance approves each payout in the admin.

## Cancellation
Late-cancel fee exists (tested in `booking-flow.test.ts`). `ProDisciplineService` handles pro-side penalties/discipline.

## Chat & calls
- In-chat filtering of phone numbers/links by `ChatRedactor` (keeps contact off-platform risk down).
- Calls go via the BLUFORCE hotline so numbers stay private (`CALL_MODE=hotline`; `direct` is for testing). `SUPPORT_PHONE` is the hotline number.

## Disputes
`disputes` table, types: `dispute`, `customer_report`, `pro_report`, `safety`. Handled by `DisputeService` and admin Disputes page (W4).
