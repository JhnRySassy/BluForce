# BLUFORCE — Detailed Setup Guide

A step-by-step guide to running BLUFORCE on your own computer: the API, the admin web, and the mobile app (Customer + Pro).

> Examples use **Windows + VS Code**. On Mac, the commands are the same except `copy` → `cp` and `ipconfig` → `ipconfig getifaddr en0`.

---

## Contents

1. [Install the tools](#part-1--install-the-tools-one-time-only)
2. [Open the project in VS Code](#part-2--open-the-project-in-vs-code)
3. [Create the Supabase project](#part-3--create-the-supabase-project)
4. [Get the keys from Supabase](#part-4--get-the-keys-from-supabase)
5. [Create the `.env` files](#part-5--create-the-env-files)
6. [Run all three](#part-6--run-all-three)
7. [Make yourself admin](#part-7--make-yourself-admin)
8. [Test the whole flow](#part-8--test-the-whole-flow)
9. [Later (before launch)](#part-9--later-before-launch)
10. [Common errors](#common-errors)

---

## Part 1 — Install the tools (one time only)

### 1. Node.js
- Go to **nodejs.org** and download **LTS (22.x)**. Install with the default options.
- Close VS Code, open it again, and check in the terminal:
  ```bash
  node -v     # should show v22.x (at least v20.12)
  npm -v
  ```

### 2. Git
Some tools need it. Go to **git-scm.com** and install with the defaults.

### 3. Expo Go on your phone
Install it from the Play Store or App Store.

### 4. Supabase account
Go to **supabase.com** and sign up (GitHub sign-in works).

> Don't install the Supabase CLI with `npm install -g supabase`. Supabase doesn't support that. This guide uses `npx supabase …` instead.

---

## Part 2 — Open the project in VS Code

1. Unzip `bluforce.zip` to a simple path with no spaces, for example `C:\Projects\bluforce`.
2. VS Code → **File → Open Folder** → pick the `bluforce` folder, the one that contains `package.json`, `apps` and `supabase`.
3. Open the terminal with **Ctrl + `** (the key above Tab).
4. Run:
   ```bash
   npm run setup
   ```
   This takes 3–10 minutes. It's finished when the prompt comes back. Warnings in yellow are fine; red **`ERR!`** lines are not.

**If PowerShell says "running scripts is disabled":** run this once, then try again:
```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

---

## Part 3 — Create the Supabase project

### 3.1 New project
1. At supabase.com, click **New project**.
2. Fill in:
   - **Name:** `bluforce`
   - **Database password:** generate a strong one and **save it**. You'll need it in 3.2.
   - **Region:** Singapore (closest to the Philippines)
3. Wait about 2 minutes until the project is ready.

### 3.2 Create the tables (migrations)
In the VS Code terminal, from the `bluforce` folder:

```bash
npx supabase login
```
A browser opens; approve it. Then:

```bash
npx supabase link --project-ref YOUR-PROJECT-REF
```
- **Where to find the project ref:** the dashboard URL is `supabase.com/dashboard/project/abcdefghijkl`. The `abcdefghijkl` part is the ref.
- When it asks for the **database password**, enter the one you saved in 3.1.

```bash
npx supabase db push --remote
```
Type `Y` when asked.

> Use `--remote`. Without it, newer Supabase CLI versions try a local database (Docker) and fail with `ECONNREFUSED 127.0.0.1:54322`.

✅ **To check:** Dashboard → **Table Editor**. You should see tables such as `profiles`, `bookings` and `services`.

### 3.3 Add the starting data (seed)
1. Dashboard → **SQL Editor** → **New query**.
2. In VS Code, open `supabase/seed.sql` and copy everything (Ctrl+A, Ctrl+C).
3. Paste it into the SQL Editor and click **Run**.

✅ **To check:** Table Editor → `services` should have 21 rows.

The seed adds platform settings, 8 Metro Manila service areas, 3 categories with 21 services, and the `WELCOME100` promo.

### 3.4 Auth settings

**Authentication → Sign In / Providers**
- **Email:** enabled, with **Confirm email** on.
- **Phone:** leave it off for now. It needs an SMS provider such as Twilio (see [Part 9](#part-9--later-before-launch)).

**Authentication → URL Configuration**
- **Site URL:** `bluforce://`
- **Redirect URLs**, add each of these:
  ```
  bluforce://auth/callback
  exp://**
  http://localhost:5173/auth/callback
  http://localhost:5173/auth/reset
  http://localhost:8081/auth/callback
  ```
  (The last one is for testing the mobile app in a browser.)

**Authentication → Emails (templates)**

On the free built-in email sender, Supabase **locks the templates** ("Set up custom SMTP to edit templates"), so you can't add the 6-digit code yet. Pick one option for testing:

- **Option A (easiest): turn off email confirmation while testing.** Go to **Sign In / Providers → Email** and switch off **Confirm email**. Sign-up logs in right away. Turn it back on before launch.
- **Option B: use the link in the email.** Keep confirmation on, and open the confirmation email **on the same phone** that has the app, then tap **Confirm email address**. The app opens and finishes sign-in. Opening the link on a computer won't work.

Before launch, set up custom SMTP (below). The templates then unlock, and you can add this line to **Confirm signup** and **Reset password**:
```
Your code: {{ .Token }}
```

**Custom SMTP with Resend (free tier)**
1. Sign up at **resend.com** → **Domains** → add and verify your domain (it gives you DNS records to add).
2. **API Keys** → create a key.
3. Supabase → **Authentication → Emails → Set up SMTP**:
   - Host: `smtp.resend.com` · Port: `465`
   - Username: `resend` · Password: your Resend API key
   - Sender email: `no-reply@yourdomain.com` · Sender name: `BLUFORCE`
4. Save. The templates are now editable, and the "team members only" sending limit no longer applies.

> ⚠️ **Email limit (built-in sender):** it only delivers to the email addresses of **members of your Supabase project**, and only a few emails per hour. For testing, sign up with your own email.

**Authentication → Multi-Factor**
- Make sure **TOTP** is enabled. The admin web requires it.

---

## Part 4 — Get the keys from Supabase

Go to Dashboard → **Project Settings → API Keys**. Copy these into Notepad for now:

| What | What it looks like | Where it goes |
|---|---|---|
| **Project URL** (Project Settings → Data API) | `https://abcdefghijkl.supabase.co` | all 3 apps |
| **Publishable / anon key** | `sb_publishable_…` or a long `eyJ…` | admin + mobile only |
| **Secret / service_role key** | `sb_secret_…` or a long `eyJ…` | **API only** |

> 🔒 **The secret key must never go in the admin or mobile `.env` files.** It can bypass all security rules.

`SUPABASE_JWT_SECRET` is optional — **leave it empty**. The API checks each session against your project's signing keys automatically, and uses the legacy secret only for older sessions that need it (it will tell you if so).

---

## Part 5 — Create the `.env` files

In the terminal, from the `bluforce` folder:

```bash
copy apps\api\.env.example apps\api\.env
copy apps\admin\.env.example apps\admin\.env
copy apps\mobile\.env.example apps\mobile\.env
```

### 5.1 `apps/api/.env`
Generate the encryption key first:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Then fill in:
```env
SUPABASE_URL=https://abcdefghijkl.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxxxxx
SUPABASE_JWT_SECRET=
DATA_ENCRYPTION_KEY=the-key-you-generated
PAYMENTS_PROVIDER=mock
ADMIN_REQUIRE_MFA=true
CALL_MODE=hotline
SUPPORT_PHONE=+63280000000
```

- Leave PayMongo, Expo, Semaphore and Resend empty for now. The API logs messages to the terminal instead of sending them.
- `PAYMENTS_PROVIDER=mock` marks online payments as paid instantly, so you can test the whole flow without PayMongo.
- `CALL_MODE=hotline` routes "Call your pro / Call the customer" through the BLUFORCE hotline (`SUPPORT_PHONE`) so numbers stay private. Use `direct` only for testing.

> 🔑 **Save the `DATA_ENCRYPTION_KEY` somewhere safe.** If you lose it, saved pro payout accounts can't be read.

### 5.2 `apps/admin/.env`
```env
VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx
VITE_API_URL=http://localhost:4000
```

### 5.3 `apps/mobile/.env`
Find your computer's IP address: run `ipconfig` in the terminal and look for **IPv4 Address** under Wi-Fi, for example `192.168.1.20`.

```env
EXPO_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx
EXPO_PUBLIC_API_URL=http://192.168.1.20:4000
EXPO_PUBLIC_PAYMONGO_PUBLIC_KEY=
EXPO_PUBLIC_ORIENTATION_VIDEO_URL=
```

- `EXPO_PUBLIC_PAYMONGO_PUBLIC_KEY` (the `pk_…` key) lets customers add cards in Wallet → Add payment method. Leave it empty and the Card tab shows a notice; GCash still works.
- `EXPO_PUBLIC_ORIENTATION_VIDEO_URL` is the Pro orientation video (P1g). Optional.

> Use the **IP**, not `localhost`. On the phone, `localhost` means the phone itself.

---

## Part 6 — Run all three

Open **3 terminals** with the **+** button in the terminal panel. Each command keeps running, so don't close those terminals.

### Terminal 1 — API
```bash
npm run dev:api
```
- ✅ **To check:** open `http://localhost:4000/health` in the browser. You should see `{"ok":true,...}`.
- If Windows Firewall asks, click **Allow access** (Private networks), or the phone can't reach the API.

### Terminal 2 — Admin web
```bash
npm run dev:admin
```
- Open `http://localhost:5173`. You should see the **BLUFORCE Admin** sign-in page.

### Terminal 3 — Mobile app
```bash
npm run dev:mobile
```
- A QR code appears.
  - **Android:** open Expo Go and scan it.
  - **iPhone:** scan it with the Camera app.
- **Rule:** the phone and computer must be on the **same Wi-Fi**.
- If it can't connect (for example on office Wi-Fi), stop it with Ctrl+C and run it in tunnel mode instead:
  ```bash
  cd apps/mobile
  npx expo start --tunnel
  ```

### No phone? Open the app in your browser
In the `dev:mobile` terminal, press **`w`**. The app opens at `http://localhost:8081`. Press **F12 → Toggle device toolbar** (Ctrl+Shift+M) to see it at phone size.

What works on web: sign-in, booking, chat, the Pro checklist, admin approval, and job offers. Photos open a file picker instead of the camera.
What doesn't: push notifications, and anything that needs a real phone.
On web you can keep `EXPO_PUBLIC_API_URL=http://localhost:4000`.

---

## Part 7 — Make yourself admin

1. **In the mobile app:** Get started → onboarding → **Use email instead** → *New here? Create an account* → confirm it (Option A or B in 3.4) → choose **"I need a service"** → permissions → your name → location (or skip).
2. **Supabase → SQL Editor** → run (use your own email):
   ```sql
   insert into admin_members (user_id, role)
   select id, 'admin' from auth.users where email = 'your-email@example.com';
   ```
3. **Admin web** (`localhost:5173`): sign in with the same email and password.
4. A **QR code** appears. Scan it with **Google Authenticator** or **Microsoft Authenticator** on your phone and enter the 6-digit code.
5. You should land on the **Overview** dashboard. Invite teammates later from **Settings & team**.

**Admin roles**

| Role | Can do |
|---|---|
| `admin` | Everything, including team management |
| `ops` | Verification, bookings, disputes, catalog, promos, reviews, people |
| `verifier` | Pro applications only |
| `support` | Bookings, disputes, promos, reviews, people |
| `finance` | Payouts and promos |

Every role can view the dashboard.

---

## Part 8 — Test the whole flow

You need **2 accounts**, both using emails that are members of your Supabase project (see the email limit in 3.4).

| # | Who | Do this |
|---|---|---|
| 1 | Pro (account 2) | Sign up → choose **"I'm a Pro"** → Welcome → checklist |
| 2 | Pro | Upload documents (ID, selfie, NBI, certificate) |
| 3 | Pro | Services & rates → Orientation → Quiz (pass score 16/20) → Payout account → **Submit** |
| 4 | Admin web | **Pro verification** → pick the applicant → **Approve** |
| 5 | Pro | Pull down to refresh → home tabs → turn on **online** (allow location) |
| 6 | Customer (account 1) | Home → choose a service → book with **GCash** (mock marks it paid instantly) |
| 7 | Pro | The offer appears with a 60-second timer → **Accept** |
| 8 | Pro | On my way → Arrived → enter the **start code** the customer sees → take an after-photo → Complete |
| 9 | Customer | **Confirm job is done** → rate |
| 10 | Admin web | Check Bookings, Payments, and the Audit log in Settings |

---

## Part 9 — Later (before launch)

### Google and Apple sign-in
Supabase → **Authentication → Sign In / Providers** → enable **Google** (needs an OAuth client from Google Cloud Console) and **Apple** (needs an Apple Developer account). Until then, those buttons show "isn't enabled yet".

### Phone / SMS sign-in
Supabase → **Authentication → Providers → Phone** → connect Twilio (or another provider) with its keys.

### PayMongo
1. Put your test keys in `apps/api/.env`:
   ```env
   PAYMENTS_PROVIDER=paymongo
   PAYMONGO_SECRET_KEY=sk_test_xxxxxxxx
   PAYMONGO_WEBHOOK_SECRET=whsk_xxxxxxxx
   ```
2. PayMongo dashboard → **Webhooks** → add `https://YOUR-API-DOMAIN/v1/webhooks/paymongo` with the events `checkout_session.payment.paid` and `payment.failed`. Copy its signing secret to `PAYMONGO_WEBHOOK_SECRET`.
3. For local testing, expose the API with a tunnel, for example:
   ```bash
   cloudflared tunnel --url http://localhost:4000
   ```

### Push notifications, camera, deep links
These need a **development build**, not Expo Go. Install **Android Studio**, then:
```bash
cd apps/mobile
npx expo run:android
```

### Notification providers (optional)
| Variable in `apps/api/.env` | Get it from |
|---|---|
| `EXPO_ACCESS_TOKEN` | expo.dev → Access tokens |
| `SEMAPHORE_API_KEY` | semaphore.co |
| `RESEND_API_KEY` | resend.com |

### Production checklist
- [ ] `NODE_ENV=production`, `ADMIN_REQUIRE_MFA=true`, `PAYMENTS_PROVIDER=paymongo`, `DATA_ENCRYPTION_KEY` set (the API refuses to start otherwise)
- [ ] Live PayMongo keys and webhook secret
- [ ] SMS provider connected in Supabase Auth
- [ ] Custom SMTP set up in Supabase Auth
- [ ] `CORS_ORIGINS` set to the real admin domain
- [ ] Supabase backups (Point-in-Time Recovery) turned on
- [ ] Terms, privacy policy and help-centre URLs in the mobile app point to real pages

---

## Common errors

| Error | Cause / fix |
|---|---|
| `Invalid environment configuration` (API) | A value is missing or wrong in `apps/api/.env`. The message names the field. |
| `Missing EXPO_PUBLIC_SUPABASE_URL` | The mobile `.env` is empty or wasn't saved. Stop Expo with Ctrl+C and run it again. |
| "Can't reach BLUFORCE" in the app | The API isn't running, the IP is wrong, the phone is on a different Wi-Fi, or the firewall is blocking port 4000. |
| Admin shows "No admin access" | The SQL in Part 7 didn't match your email. Check that it's the same email you signed up with. |
| The email code never arrives | The built-in sender can't include a code and has a sending limit. Use Option A or B in 3.4, or set up SMTP. |
| `ECONNREFUSED 127.0.0.1:54322` on `db push` | Add `--remote`: `npx supabase db push --remote`. Without it the CLI looks for a local Docker database. |
| "You're signed in, but we couldn't load your account" | The app now shows the API's reason. Most common: the API isn't running or can't be reached; `SUPABASE_URL` mismatch; or a project that uses the legacy JWT secret (set `SUPABASE_JWT_SECRET`). |
| Sign-in seems to do nothing | Usually email confirmation is on and the email has no code (templates locked). Use Option A in 3.4, or tap the link in the email on the same device. |
| `supabase link` fails | Wrong project ref or database password. Reset the password in Project Settings → Database. |
| "running scripts is disabled" (PowerShell) | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. |
| `Unable to resolve "react-native-web"` | Web support isn't installed. In `apps/mobile`, run `npx expo install react-native-web @expo/metro-runtime react-dom`. |
| A notification warning in Expo Go | Expected. Push only works in a development build; the app still runs. |
| `npm run setup` shows red `ERR!` | Check `node -v` is 20.12 or newer, delete the `node_modules` folders, and run it again. |

---

## Quick reference

```bash
npm run setup        # install everything (first time)
npm run dev:api      # API        → http://localhost:4000/health
npm run dev:admin    # Admin web  → http://localhost:5173
npm run dev:mobile   # Mobile app → scan the QR code
npm test             # run tests
npm run typecheck    # check TypeScript in all apps
```

See also: [README.md](../README.md) for the project overview and deployment, and [ARCHITECTURE.md](ARCHITECTURE.md) for how the code is organized.

---

## Security hardening (run once)

1. **Run the new migration.** Supabase dashboard -> **SQL Editor** -> open `supabase/migrations/20261216000001_security_hardening.sql`, paste it, **Run**.
   It adds the safe cash-out / payout / promo / credit functions and limits uploads to images (PDF for pro documents).
   The API needs this migration before cash-out, payout approval, promos and credits will work.
2. **Password rules on the server.** Supabase -> **Authentication -> Sign In / Providers -> Email**: set **Minimum password length** to `8`
   and **Password requirements** to *Lowercase, uppercase, digits and symbols*. (`config.toml` only applies to a local Supabase, not the hosted project.)
3. **Before launch only:** in **Authentication -> URL Configuration** remove `exp://**` and every `http://localhost...` redirect URL.
4. **Before launch only:** the mobile build must use an `https://` API address (`EXPO_PUBLIC_API_URL`).

