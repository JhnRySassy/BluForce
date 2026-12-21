---
title: Money, Pricing & Payments
tags: [bluforce, money, pricing, payments, payouts]
---

# 08 — Money, Pricing & Payments

Back to [[00 - Index (Read First)]] · **Status of paid integrations:** [[11 - Deferred Paid Services (Testing Mode)]]

## Hard rules
- All amounts are **integer centavos**. **No floats** in any money path. Use the `Money` value object (`packages/shared/src/money.ts`): immutable, `percent(bps)`, `format()`.
- Prices are computed by `PricingCalculator` (`pricing.ts`) in the shared package — never re-implement it in a screen.
- Never show or truncate prices badly: dynamic type up to 130% must keep prices fully visible.

## Quote components
Job price · service fee · promo · credits · platform fee · pro earnings · extra-work splits.

| Setting | Default | Where configurable |
|---|---|---|
| Platform fee | **15 %** of job price | Admin → Settings & team (`platform_settings`) |
| Service fee | **₱199** | same |
| Minimum cash-out | **₱500** | same / constants |

**Promos and credits are funded by BLUFORCE**: they reduce what the customer pays, never what the pro earns. Seeded promo: `WELCOME100`.

## Payment methods
- GCash, card, Maya → PayMongo Checkout (`PayMongoProvider`).
- **Cash** → `CashPaymentProvider`; cash jobs: pro collects the total; ledger records earnings and subtracts the collected cash, so the platform fee comes out of the pro's balance. Tables: `due_payments`, `pro_due_ledger` (migration `cash_due`), `DueService`.
- **Mock** → `MockPaymentProvider` marks online payments paid instantly (testing). Production refuses to start with mock.

## Money flow
`payments` → on `payment.succeeded` event → matching starts. On `booking.completed` → `SettlementService` writes `earnings_ledger`. Pros request `payouts` (status: requested → approved → sent / failed / on_hold). Payout account numbers are **AES-256-GCM encrypted** (`DATA_ENCRYPTION_KEY`); only last 4 digits are ever returned.

## Refunds
Go back through the original provider. Partial refunds supported from bookings and dispute resolutions (`refunds` table, `payment_status`: pending, paid, failed, refunded, partially_refunded, cash_due, cash_collected).

## Wallet
`wallet_credits`, `payment_methods`, referral credits (`referrals`, `ReferralService`). Screen I4 "Wallet & payment".

## Current reality (important)
Live payments are **not set up**. `PAYMENTS_PROVIDER=mock`, `NODE_ENV=development` on Render so mock is allowed. Before launch: `NODE_ENV=production`, `PAYMENTS_PROVIDER=paymongo`, PayMongo keys + webhook (`/v1/webhooks/paymongo`, events `checkout_session.payment.paid`, `payment.failed`).
