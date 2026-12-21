---
title: Architecture
tags: [bluforce, architecture, api, oop]
---

# 02 — Architecture

Back to [[00 - Index (Read First)]] · Code map: [[03 - Repo Map & Tech Stack]] · Money: [[08 - Money, Pricing & Payments]]

```
 Mobile app (Expo)          Admin web (Vite)
   Customer │ Pro                 │
        └───┴──── HTTPS + JWT ────┤      Supabase Auth     (sign-in, codes, MFA TOTP)
                                  ▼      Supabase Realtime (live booking/chat/offers, RLS-filtered)
                         Express API (Node)   Supabase Storage (signed upload URLs only)
          routes → services → repositories → Supabase Postgres (service role)
                     └── providers: PayMongo · Expo push · Semaphore SMS · Resend email
```

## Golden rule
**Clients read live data through Realtime (RLS-filtered). Every write goes through the API.** The API owns validation (Zod), permissions, money and the booking state machine, and writes an audit log for admin actions.

## API layering (`apps/api/src`)
```
http/routes/*      thin Express routers: parse (Zod) → call service → JSON
services/*         business rules (classes) — depend only on interfaces
repositories/*     I*Repository interfaces + Supabase implementations
providers/*        swappable adapters: payments, payouts, notifications, storage, calls
auth/*             token verification + Supabase admin auth
core/*             errors, logger, clock, event bus, field encryption, geo
container.ts       composition root — the ONLY place that knows concrete classes
```
Routers contain **no business logic**.

## OOP conventions (project requirement)
- **Encapsulation:** `Money` hides centavos; `FieldCipher` hides AES-256-GCM; `BookingStateMachine` hides its table.
- **Abstraction / DI:** services take interfaces (`IBookingRepository`…); `Container` wires concretes.
- **Inheritance:** `SupabaseRepository` base class; `AppError` → `ValidationError`, `NotFoundError`, `ConflictError`, `BusinessRuleError` mapped to HTTP codes in one place.
- **Polymorphism:** `PaymentProviderRegistry` picks `PayMongoProvider` / `CashPaymentProvider` / `MockPaymentProvider`; notification channels (`ExpoPushChannel`, `SemaphoreSmsChannel`, `ResendEmailChannel`, `LogChannel`); `JwksTokenVerifier` vs `SecretTokenVerifier`; `SystemClock` vs `FixedClock`.
- **SRP:** `MatchingService` only dispatches offers; `SettlementService` only writes the ledger; `BookingPresenter` only shapes DTOs.
- **Open/closed:** new payment/payout/notification provider = new class + register in `container.ts`.
- **Observer:** `EventBus` — `payment.succeeded` → start matching; `booking.completed` → settle; `booking.expired` → refund + release promo/credits.
- **Repository + Service layer** patterns.

React UIs use **functional components + hooks**. On the client, anything that talks to the outside world is a **class** (`ApiClient`, `ChunkedSecureStorage`, `BookingService`, `AccountService`, `ProService`, `CatalogService`, `PhotoService`, `PayMongoTokenizer`, `BookingDraft`).

## Shared package (`packages/shared`)
`booking.ts` (statuses, `TRANSITIONS`, `BookingStateMachine`) · `money.ts` (`Money`) · `pricing.ts` (`PricingCalculator`) · `roles.ts` (`roleCan`) · `schemas.ts` (Zod contracts for API *and* forms) · `types.ts` (DTOs). Because the state machine and pricing live here, API/admin/app cannot disagree.

## Background jobs
`JobScheduler` + `maintenance.ts`: offer expiry (every 5 s), auto-confirm after 24 h, document expiry, account deletion. Run with `RUN_JOBS=true` on **exactly one** instance.

## Tests
`packages/shared` (state machine, money, pricing) · `apps/api/test/` — `booking-flow`, `due`, `overview-trend`, `payout`, `providers` using in-memory fakes (`test/fakes.ts`) and `FixedClock`.
