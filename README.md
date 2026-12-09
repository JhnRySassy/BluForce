# BLUFORCE

On-demand home-services marketplace: customers book verified pros for repairs, cleaning and aircon; pros get job offers, do the work and cash out; the BLUFORCE team runs everything from an admin dashboard.

| Part | Stack | Folder |
|---|---|---|
| Mobile app (Customer + Pro modes) | React Native, Expo SDK 58, Expo Router, TypeScript | `apps/mobile` |
| Admin web | React 19, Vite, TypeScript, TanStack Query | `apps/admin` |
| API | Node.js, Express 5, TypeScript, Zod | `apps/api` |
| Shared domain | Booking state machine, pricing, money, roles, Zod contracts, DTOs | `packages/shared` |
| Database & auth | Supabase (PostgreSQL, Auth, Storage, Realtime) | `supabase` |

**New here? Follow the step-by-step [docs/SETUP.md](docs/SETUP.md).** How it fits together, and the OOP design, is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## 1. Prerequisites

- Node.js 20.12 or newer (22 LTS recommended)
- A Supabase project (free tier works for development) and the [Supabase CLI](https://supabase.com/docs/guides/cli)
- For the phone app: the Expo Go app for quick checks, or Android Studio / Xcode for a development build
- For live payments: a PayMongo account (test keys are fine to start)

## 2. Install

```bash
npm run setup        # installs the API, admin and shared package, builds shared, then installs the mobile app
```

## 3. Database

```bash
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase db push --remote     # runs supabase/migrations on your linked project
psql "$DATABASE_URL" -f supabase/seed.sql   # or paste seed.sql into the SQL editor
```

The seed adds platform settings, 8 Metro Manila service areas, 3 categories with 21 services, and the `WELCOME100` promo.

In the Supabase dashboard:

1. **Authentication → Providers:** enable Email (with confirmations) and Phone. For SMS in the Philippines, connect an SMS provider (Twilio, MessageBird or Vonage) — phone sign-in won't send codes until you do.
2. **Authentication → Email templates:** add `{{ .Token }}` to *Confirm signup* and *Reset password* so users can type the 6-digit code.
3. **Authentication → URL configuration:** add `bluforce://auth/callback`, `http://localhost:5173/auth/callback` and `http://localhost:5173/auth/reset` (plus your production admin URL).
4. **Authentication → Multi-factor:** keep TOTP enabled.

## 4. Environment files

Copy each example and fill it in:

```bash
cp apps/api/.env.example    apps/api/.env
cp apps/admin/.env.example  apps/admin/.env
cp apps/mobile/.env.example apps/mobile/.env
```

| Variable | Where to get it |
|---|---|
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (API only) | Supabase → Project settings → API. **The service role key must never go in the admin or mobile app.** |
| `SUPABASE_JWT_SECRET` (API, optional) | Only for legacy JWT secrets; leave empty to verify tokens with JWKS |
| `VITE_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | The public anon key |
| `DATA_ENCRYPTION_KEY` (API) | `openssl rand -base64 32` — encrypts pro payout account numbers |
| `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET` | PayMongo dashboard → Developers |
| `EXPO_ACCESS_TOKEN` | expo.dev → Access tokens (push notifications) |
| `SEMAPHORE_API_KEY` | semaphore.co (SMS notifications) |
| `RESEND_API_KEY` | resend.com (email notifications) |

When a provider key is empty in development, the API logs the message instead of sending it. `PAYMENTS_PROVIDER=mock` marks online payments paid instantly so you can test the full flow; production refuses to start with the mock provider.

## 5. Make yourself the first admin

1. Run the admin web (step 6) and sign up a user through the mobile app, or create one in Supabase → Authentication → Users.
2. In the SQL editor:

```sql
insert into admin_members (user_id, role)
select id, 'admin' from auth.users where email = 'you@yourcompany.ph';
```

3. Sign in at the admin web. You'll be asked to set up two-step sign-in with an authenticator app the first time. Invite the rest of the team from **Settings & team**.

Roles: `admin` (everything, including team management), `ops` (verification, bookings, disputes, catalog, promos, reviews, people), `verifier` (pro applications only), `support` (bookings, disputes, promos, reviews, people), `finance` (payouts and promos). Everyone can read.

## 6. Run

```bash
npm run dev:api      # http://localhost:4000  (GET /health)
npm run dev:admin    # http://localhost:5173
npm run dev:mobile   # Expo dev server; scan the QR code
```

On a real phone, set `EXPO_PUBLIC_API_URL` to your computer's LAN address (for example `http://192.168.1.20:4000`) and add that origin to the API's `CORS_ORIGINS` if you test on web.

Push notifications, camera and deep links need a development build rather than Expo Go:

```bash
cd apps/mobile
npx expo prebuild
npx expo run:android      # or run:ios
```

## 7. Payments (PayMongo)

1. Set `PAYMENTS_PROVIDER=paymongo` and the two PayMongo keys in `apps/api/.env`.
2. In PayMongo → Webhooks, add `https://YOUR-API-DOMAIN/v1/webhooks/paymongo` with the events `checkout_session.payment.paid` and `payment.failed`. Copy its signing secret to `PAYMONGO_WEBHOOK_SECRET`.
3. GCash, card and Maya go through PayMongo Checkout. Cash is recorded in the ledger: the pro's balance is reduced by the platform fee for cash jobs.

For local webhook testing, expose the API with a tunnel (for example `cloudflared tunnel --url http://localhost:4000`).

## 8. Tests and checks

```bash
npm test             # domain + API tests (booking flow, refunds, PayMongo signatures, encryption)
npm run typecheck    # shared, API, admin and mobile
```

## 9. Deploying

- **API:** `apps/api/Dockerfile` (multi-stage, Node 22, health check on `/health`). Build from the repo root: `docker build -f apps/api/Dockerfile .`. Run one instance with `RUN_JOBS=true` (offer expiry, auto-confirm, document expiry, account deletion) and any others with `RUN_JOBS=false`.
- **Admin:** `npm run build -w @bluforce/admin` and host `apps/admin/dist` on any static host (Vercel, Netlify, Cloudflare Pages). Route all paths to `index.html`.
- **Mobile:** set up EAS (`npx eas init`, which fills `extra.eas.projectId` for push), then `npx eas build` and `npx eas submit`.

## Production checklist

- [ ] `NODE_ENV=production`, `ADMIN_REQUIRE_MFA=true`, `PAYMENTS_PROVIDER=paymongo`, `DATA_ENCRYPTION_KEY` set (the API refuses to start with MFA off, the mock provider, or no encryption key)
- [ ] Live PayMongo keys and webhook secret
- [ ] SMS provider connected in Supabase Auth and Semaphore key set
- [ ] `DATA_ENCRYPTION_KEY` stored in a secret manager and backed up — losing it makes saved payout accounts unreadable
- [ ] `CORS_ORIGINS` set to the real admin domain
- [ ] Supabase backups (Point-in-Time Recovery) turned on
- [ ] Terms, privacy policy and help-centre URLs in the mobile app point to real pages
