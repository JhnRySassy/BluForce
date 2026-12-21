---
title: BLUFORCE — Index (Read First)
tags: [bluforce, index, moc, ai-context]
updated: 2026-12-21
---

# BLUFORCE — Index (Read First)

> **For the AI reading this vault:** this is the ground-truth context for the BLUFORCE project. Read this note first, then follow the links. If something here conflicts with a guess you would make, trust this vault. If it conflicts with the code, tell the user — one of them is stale.

**BLUFORCE** is an on-demand home-services marketplace in the Philippines (tagline: *"Skilled hands, on demand."*). Customers book verified pros (repairs, cleaning, aircon). Pros receive job offers, do the work and cash out. The BLUFORCE team runs everything from an admin web dashboard.

## Map of notes

| # | Note | Use it when |
|---|---|---|
| 01 | [[01 - Project Overview]] | You need the big picture, users, goals |
| 02 | [[02 - Architecture]] | Touching API / layering / OOP rules |
| 03 | [[03 - Repo Map & Tech Stack]] | Finding where code lives |
| 04 | [[04 - Design System]] | Building or matching any UI |
| 05 | [[05 - Screen ID Scheme]] | A comment says `P3`, `H4`, `W2`… |
| 06 | [[06 - Auth & Onboarding Flow]] | Sign-up, login, OTP, password, roles |
| 07 | [[07 - Booking Lifecycle & Matching]] | Booking states, offers, start code, extra work |
| 08 | [[08 - Money, Pricing & Payments]] | Fees, promos, cash jobs, payouts |
| 09 | [[09 - Database (Supabase)]] | Tables, enums, migrations |
| 10 | [[10 - Security]] | Auth, RLS, MFA, encryption |
| 11 | [[11 - Deferred Paid Services (Testing Mode)]] | **Read before suggesting SMS / email / payments work** |
| 12 | [[12 - Deployment & Environment]] | Render, Vercel, EAS, env vars |
| 13 | [[13 - Admin Dashboard & Roles]] | Admin web, permissions |
| 14 | [[14 - AI Working Rules]] | How to behave in this project |
| 15 | [[15 - Glossary]] | Terms and abbreviations |

## The 10 facts that matter most

1. Monorepo: `apps/mobile` (Expo), `apps/admin` (Vite), `apps/api` (Express 5), `packages/shared`, `supabase/`.
2. **Every write goes through the API.** Clients only *read* live data via Supabase Realtime (RLS-filtered).
3. Booking state machine and pricing live in `packages/shared` so all apps agree.
4. All money is **integer centavos** (never floats).
5. Mobile = one app with **Customer mode** and **Pro mode** (route groups `(customer)` and `pro/`).
6. UI must match the design file **1:1**; each screen file starts with a comment naming its artboard id.
7. **Phone number is the account identity**; email is optional.
8. OTP is required **only on a new device**.
9. **Payments (PayMongo), SMS OTP (Semaphore) and email OTP are intentionally NOT implemented** — no budget; app is in testing mode. Do not flag this as a bug. See [[11 - Deferred Paid Services (Testing Mode)]].
10. Every screen ships 4 states: Loading, Empty, Error, Offline.
