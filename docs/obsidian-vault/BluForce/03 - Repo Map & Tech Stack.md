---
title: Repo Map & Tech Stack
tags: [bluforce, repo, stack]
---

# 03 — Repo Map & Tech Stack

Back to [[00 - Index (Read First)]] · See also [[02 - Architecture]]

## Stack
| Part | Stack | Folder |
|---|---|---|
| Mobile (Customer + Pro) | React Native, Expo SDK 58, Expo Router, TypeScript | `apps/mobile` |
| Admin web | React 19, Vite, TypeScript, TanStack Query | `apps/admin` |
| API | Node ≥20.12 (22 LTS), Express 5, TypeScript, Zod, pino, tsup, Vitest | `apps/api` |
| Shared domain | State machine, pricing, money, roles, Zod, DTOs | `packages/shared` |
| DB & auth | Supabase (Postgres, Auth, Storage, Realtime) | `supabase/` |

npm workspaces: `packages/*`, `apps/api`, `apps/admin`. **Mobile is installed separately** (`apps/mobile` has its own `package-lock.json`).

## Commands
```powershell
npm run setup        # install all + build shared + install mobile
npm run dev:api      # http://localhost:4000  (GET /health)
npm run dev:admin    # http://localhost:5173
npm run dev:mobile   # Expo dev server
npm test             # shared + API tests
npm run typecheck    # shared, API, admin, mobile
```

## Where things live
**Mobile (`apps/mobile`)**
- `app/(auth)/` — A1 splash, A2 intro, A3 sign-in/log-in, A4 OTP, create-account, forgot
- `app/onboarding/` — role, permissions, password (A5b), setup, location (A6)
- `app/(customer)/(tabs)/` — B1 home · bookings · inbox · account
- `app/(customer)/…` — categories, service, pros, booking G1–G4, live job H1–H7, account I4–I21
- `app/pro/` + `app/pro/(tabs)/` — P0–P7 (welcome, verification checklist, jobs, earnings, me)
- `src/design/` — `tokens.ts`, `kit.tsx`, `Icon.tsx`, `NavIsland.tsx`, `MapArt.tsx`, `pro.tsx`
- `src/services/` — API-backed classes, one instance each in `services/index.ts`
- `src/booking/` — `BookingDraft` (immutable value object) + `BookingFlow` provider
- `src/screens/` — views shared by both modes (Chat, CallSheet, Safety, Notifications, Support, Logout, Otp, PasswordForm)
- `src/lib/` — `api.ts`, `deviceTrust.ts`, `password.ts`, `mask.ts`, `secureStorage.ts`, `push.ts`, …

**API (`apps/api/src`)** — see [[02 - Architecture]]. Notable services: `BookingService`, `MatchingService`, `PricingService`, `PaymentService`, `SettlementService`, `EarningsService`, `DisputeService`, `DueService`, `ProOnboardingService`, `ProDisciplineService`, `ChatRedactor`, `ReviewService`, and `services/admin/*`, `services/account/*`.

**Admin (`apps/admin/src`)** — `auth/`, `components/`, `lib/`, `pages/` (Overview, Bookings, Disputes, Verification, People, Payments, Services, Promos, Reviews, Settings, Support).

**Docs in repo:** `README.md`, `docs/SETUP.md`, `docs/ARCHITECTURE.md`, `docs/DEPLOY.md`, `UPDATE-README.md`.

**Deploy config:** `render.yaml` (API), `vercel.json` (admin), `apps/mobile/eas.json` (APK), `apps/api/Dockerfile`.

## Naming conventions
- Screen file's first line: a doc comment naming its artboard, e.g. `/** P3 · New request (BF-T-Request) */`. Keep it when editing.
- Domain records are camelCase; SQL is snake_case (repositories translate).
