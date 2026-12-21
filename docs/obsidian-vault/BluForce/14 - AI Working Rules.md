---
title: AI Working Rules
tags: [bluforce, ai, rules, conventions]
---

# 14 — AI Working Rules

Back to [[00 - Index (Read First)]]

## Do
- Match the design file **1:1** ([[04 - Design System]]); keep each screen's artboard comment.
- Give every screen **Loading / Empty / Error / Offline** states.
- Put business rules in **services**, SQL in **repositories**, wiring in **`container.ts`**; routers stay thin ([[02 - Architecture]]).
- Import statuses, pricing, money, roles and Zod schemas from **`@bluforce/shared`**; rebuild shared (`npm run build:shared`) after changing it.
- Money = integer centavos via `Money`.
- Schema change = new migration file.
- Use functional components + hooks in UIs; use **classes** for anything that talks to the API/storage/payments.
- Check current code against [[06 - Auth & Onboarding Flow]] before touching auth.
- Support English + Filipino strings; icon buttons need labels.
- Run `npm test` and `npm run typecheck` before calling work done.
- Treat files as source of truth over memory — verify a function/file still exists before recommending it.

## Don't
- Don't propose/build SMS, email-OTP or PayMongo setup, and don't flag their absence as bugs ([[11 - Deferred Paid Services (Testing Mode)]]).
- Don't write to the DB from clients; don't put the service-role key anywhere but the API.
- Don't use Volt (`#D7FF3A`) on white backgrounds.
- Don't use a full-screen spinner for loading.
- Don't hard-code booking transitions or fee math in screens.
- Don't commit `.env` files or secrets.
- Don't edit already-applied migrations.

## Working style with this user
- The user writes in **Taglish** (Tagalog + English). Reply in the language they use; keep code, identifiers and commit messages in English.
- Windows + PowerShell environment; repo path `C:\Users\Sisa\Documents\BluForce`.
- Confirm before anything destructive or outward-facing (push, deploy, delete).

## Suggested prompt header for other AIs
> You are assisting on BLUFORCE, a PH on-demand home-services marketplace (Expo mobile app with Customer+Pro modes, Vite admin, Express API, Supabase). Read the vault index first. Money is integer centavos, writes go through the API, UI matches the design file 1:1, and payments/SMS/email OTP are intentionally deferred (testing mode).
