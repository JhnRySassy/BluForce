---
title: Deferred Paid Services (Testing Mode)
tags: [bluforce, decision, payments, sms, otp, budget]
decided: 2026-12-16
importance: high
---

# 11 — Deferred Paid Services (Testing Mode)

Back to [[00 - Index (Read First)]] · Related: [[06 - Auth & Onboarding Flow]], [[08 - Money, Pricing & Payments]], [[10 - Security]]

## Decision (2026-12-16)
The team **decided NOT to implement, for now**:
- **Payments** (PayMongo)
- **Mobile-number OTP** (Semaphore SMS)
- **Email OTP** (custom SMTP / Resend + a domain)

The team has not subscribed to these services and needs budget first. **The app is only for testing.**

## Why
They need paid subscriptions and a domain. No money yet.

## How the AI must behave
- ❌ **Don't** propose or build SMTP / SMS / PayMongo setup.
- ❌ **Don't** flag their absence as a bug: mock payments, "Confirm email" turned off, no OTP delivery are all **expected**.
- ✅ Design and code so they can be switched on later (providers are already pluggable — see [[02 - Architecture]]).
- ✅ **Re-surface them only before launch** (see checklist below).
- Security-review items that depend on them (new-device OTP enforcement, email verification, webhook/refund races) are **deferred, not dropped**.

## Current testing setup
- `PAYMENTS_PROVIDER=mock` → online payments marked paid instantly.
- Render `NODE_ENV=development` (the Dockerfile sets production, which would refuse mock — `render.yaml` overrides it).
- Notification providers with empty keys → `LogChannel` logs the message instead of sending.
- Auth A3 shows both Mobile and Email tabs; the user tests with **email codes** from Supabase.
- `CALL_MODE=hotline` with placeholder `SUPPORT_PHONE=+63280000000`.

## Before-launch checklist (re-surface then)
- [ ] `NODE_ENV=production`, `PAYMENTS_PROVIDER=paymongo`, live PayMongo keys + webhook secret
- [ ] SMS provider connected in Supabase Auth + `SEMAPHORE_API_KEY`
- [ ] Email provider (`RESEND_API_KEY`, verified domain, real `EMAIL_FROM`)
- [ ] Enforce new-device OTP, email verification
- [ ] Real support hotline number
- [ ] Terms / privacy / help-centre URLs real
- [ ] Supabase PITR backups on; `DATA_ENCRYPTION_KEY` in a secret manager
