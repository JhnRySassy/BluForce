---
title: Deployment & Environment
tags: [bluforce, deploy, render, vercel, eas, env]
---

# 12 — Deployment & Environment

Back to [[00 - Index (Read First)]] · Full guide in repo: `docs/DEPLOY.md`, `docs/SETUP.md`

## Targets
| Part | Host | Config |
|---|---|---|
| API | **Render** (Docker, region Singapore, free plan, health `/health`, autoDeploy) | `render.yaml`, `apps/api/Dockerfile` (multi-stage, Node 22) |
| Admin | **Vercel** (static, all paths → `index.html`) | `vercel.json` |
| Mobile | **EAS** → Android APK (iOS later) | `apps/mobile/eas.json`, `app.json` |
| DB/Auth | **Supabase** | `supabase/` |

**Order:** API first → admin → connect them (CORS + Supabase redirect URLs) → build APK.

## Env variables
**API (`apps/api/.env`)** — `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (secret), `SUPABASE_JWT_SECRET` (optional), `DATA_ENCRYPTION_KEY`, `CORS_ORIGINS`, `ADMIN_REQUIRE_MFA`, `PAYMENTS_PROVIDER` (`mock`|`paymongo`), `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, `PAYMENT_SUCCESS_URL`/`PAYMENT_CANCEL_URL` (deep links `bluforce://payment/...`), `EXPO_ACCESS_TOKEN`, `SEMAPHORE_API_KEY`/`SEMAPHORE_SENDER_NAME`, `RESEND_API_KEY`/`EMAIL_FROM`, `CALL_MODE`, `SUPPORT_PHONE`, `RUN_JOBS`, `LOG_LEVEL`, `PORT` (4000).
**Admin (`apps/admin/.env`)** — `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (no trailing `/`).
**Mobile (`apps/mobile/.env`)** — `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_PAYMONGO_PUBLIC_KEY`, `EXPO_PUBLIC_ORIENTATION_VIDEO_URL`.

`.env` files are gitignored. Never put the service-role key in admin or mobile. Env vars in Vite/EAS are baked at build time → redeploy/rebuild after changing.

## Render specifics
- Secrets with `sync: false`: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DATA_ENCRYPTION_KEY`, `CORS_ORIGINS`.
- `RUN_JOBS=true` on exactly one instance.
- Free plan sleeps → "Network request failed" can just mean the API is waking up.
- Testing values: `NODE_ENV=development`, `PAYMENTS_PROVIDER=mock` — see [[11 - Deferred Paid Services (Testing Mode)]].

## Supabase dashboard
Auth providers (Email with confirmation, Phone), email templates include `{{ .Token }}`, redirect URLs (`bluforce://auth/callback`, `http://localhost:5173/auth/callback`, `.../auth/reset`, plus prod admin URL), TOTP MFA enabled.

## Common problems
| Symptom | Cause |
|---|---|
| Admin "Can't reach the API" | Wrong `VITE_API_URL` or API asleep; redeploy admin after env change |
| Admin CORS error | Vercel URL missing in `CORS_ORIGINS` |
| Admin login redirect error | URL missing in Supabase redirect URLs |
| App blank / Supabase error | EAS env vars not set before build → set and rebuild |
| Render: "mock not allowed in production" | `NODE_ENV` became `production` |
