---
title: Admin Dashboard & Roles
tags: [bluforce, admin, roles, permissions]
---

# 13 — Admin Dashboard & Roles

Back to [[00 - Index (Read First)]] · Screens W1–W11: [[05 - Screen ID Scheme]] · Security: [[10 - Security]]

Web app in `apps/admin` (React 19 + Vite + TanStack Query). Sign-in requires **TOTP** (first login enrols an authenticator via QR).

## Pages (W1–W11)
Overview · Pro verification · Bookings (detail: cancel / refund / reassign) · Disputes · Customers · Pros · Payments & payouts · Services & areas · Promos · Reviews · Settings & team (rules, team roles, audit log). Also a Support page and a command palette.

## Roles (`admin_role`)
| Role | Can |
|---|---|
| `admin` | Everything, including team management |
| `ops` | Verification, bookings, disputes, catalog, promos, reviews, people |
| `verifier` | Pro applications only |
| `support` | Bookings, disputes, promos, reviews, people |
| `finance` | Payouts and promos |
Everyone can read. Permission map: `packages/shared/src/roles.ts` (`roleCan`).

## Rules
- UI hides nav/buttons the role can't use, but **the API enforces regardless**.
- Every admin action is audit-logged.
- First admin: insert a row into `admin_members` (`role='admin'`) for your auth user.
- Pro verification statuses: draft → submitted → in_review → approved | action_needed | rejected | suspended.
