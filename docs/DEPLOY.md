# BLUFORCE — Deployment Guide (Render + Vercel + EAS)

Step-by-step guide to put BLUFORCE online: the **API** on Render, the **Admin web** on Vercel, and the **Android APK** through EAS.

**Order matters:** API first (the admin and mobile need its URL), then admin, then connect them, then build the APK.

## Contents

- [Part 0 — Prepare the files](#part-0--prepare-the-files)
- [Part 1 — Deploy the API on Render](#part-1--deploy-the-api-on-render)
- [Part 2 — Deploy the Admin on Vercel](#part-2--deploy-the-admin-on-vercel)
- [Part 3 — Connect the three parts](#part-3--connect-the-three-parts)
- [Part 4 — Build the APK](#part-4--build-the-apk)
- [Part 5 — Testing](#part-5--testing)
- [URL summary](#url-summary)
- [Common problems](#common-problems)

---

## Part 0 — Prepare the files

### Step 0.1: Push the new files to GitHub

Render and Vercel take your code from GitHub, so the deployment files must be there.

In the terminal, from `C:\Users\Sisa\Documents\BluForce`:

```powershell
git add render.yaml vercel.json apps/admin/.env.example apps/mobile/eas.json apps/mobile/app.json
git commit -m "Add deployment config for Render, Vercel and EAS"
git push origin main
```

**Check:** open `github.com/JhnRySassy/BluForce` and look for `render.yaml` and `vercel.json` in the file list.

Your `.env` files are **not** on GitHub because they are in `.gitignore`. That is correct: it keeps your secret keys private.

### Step 0.2: Get the values from your API `.env`

Open `apps/api/.env` and find these. You need them later in Render:

| Name | What it is |
|---|---|
| `SUPABASE_URL` | Your `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | The secret key (`sb_secret_...`). Never show it to anyone. |
| `DATA_ENCRYPTION_KEY` | The generated base64 key |

You also need the **anon / publishable key** (`sb_publishable_...`). It is in `apps/mobile/.env` as `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

> **On another laptop:** `.env` files are not in the repo, so they will not be there after you clone. Copy the values above to a safe place (password manager) before you switch.

---

## Part 1 — Deploy the API on Render

### Step 1.1: Create an account

1. Go to **render.com** and click **Get Started**.
2. Sign up with **GitHub**. This connects your repo automatically.

### Step 1.2: Create a Blueprint

1. In the Render dashboard, click **New +** at the top, then **Blueprint**.
2. Choose the **BluForce** repo. If it is not listed, click **Configure account** and allow Render to see the repo.
3. Render reads `render.yaml` and shows the `bluforce-api` service.

### Step 1.3: Enter the four secrets

Render asks for the values marked `sync: false`:

| Key | Enter |
|---|---|
| `SUPABASE_URL` | Copy from `.env` |
| `SUPABASE_SERVICE_ROLE_KEY` | Copy from `.env` |
| `DATA_ENCRYPTION_KEY` | The **same key** as in your `.env`. If you change it, saved payout accounts can no longer be read. |
| `CORS_ORIGINS` | Put `http://localhost:5173` for now. You change it in Part 3. |

Click **Apply** (or **Deploy Blueprint**).

### Step 1.4: Wait for the build

- The first build takes 5 to 10 minutes.
- Click `bluforce-api` to see the **Logs**.
- It worked when the log says **"BLUFORCE API listening"** and the status is **Live** (green).

### Step 1.5: Get the URL

At the top of the service page you will see a URL like:

```
https://bluforce-api.onrender.com
```

The exact name may have extra letters. **Copy the real one you see.**

**Check:** open `https://<your-URL>/health` in the browser. You should see `{"ok":true,...}`.

> When the API is asleep, the first request takes 30 to 60 seconds. Just wait.

### If the deploy fails

| What the Logs say | Cause | Fix |
|---|---|---|
| `PAYMENTS_PROVIDER=mock is not allowed in production` | `NODE_ENV` became `production` | In Render → Environment, check `NODE_ENV=development` |
| `DATA_ENCRYPTION_KEY is required` | The value is empty | Add it in Environment |
| Error about the Supabase URL/key | Bad copy | Copy again, no space at the end |

---

## Part 2 — Deploy the Admin on Vercel

### Step 2.1: Create an account

1. Go to **vercel.com** and click **Sign Up**.
2. Choose **Continue with GitHub**. Pick **Hobby** (free).

### Step 2.2: Import the repo

1. Click **Add New… → Project**.
2. Find **BluForce** and click **Import**.

### Step 2.3: Settings

| Setting | Value |
|---|---|
| **Framework Preset** | `Other` |
| **Root Directory** | leave as `./` (do not change) |
| **Build and Output Settings** | leave alone; they come from `vercel.json` |

### Step 2.4: Environment Variables

Open **Environment Variables** and add three:

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase URL |
| `VITE_SUPABASE_ANON_KEY` | The **anon / publishable** key (`sb_publishable_...`) |
| `VITE_API_URL` | The Render URL from Step 1.5, **no `/` at the end** |

> ⚠️ Anon key only. **Never put the secret / service role key here.**

### Step 2.5: Deploy

Click **Deploy**. It takes 2 to 3 minutes. When it finishes you get a URL like:

```
https://bluforce-xxxx.vercel.app
```

Copy it.

---

## Part 3 — Connect the three parts

If you skip this, the admin cannot log in.

### Step 3.1: Allow the admin on the API (CORS)

1. Render → `bluforce-api` → **Environment**.
2. Change `CORS_ORIGINS` to your Vercel URL, for example:
   ```
   https://bluforce-xxxx.vercel.app
   ```
   To keep local working too, separate with a comma:
   `https://bluforce-xxxx.vercel.app,http://localhost:5173`
3. Click **Save Changes**. It redeploys automatically.

### Step 3.2: Allow it in Supabase

1. Supabase Dashboard → **Authentication → URL Configuration**.
2. Under **Redirect URLs**, add these two (use your own domain):
   ```
   https://bluforce-xxxx.vercel.app/auth/callback
   https://bluforce-xxxx.vercel.app/auth/reset
   ```
3. Save.

**Check:** open the Vercel URL and log in. It asks for the authenticator code if your admin account is already set up (see Part 7 of [SETUP.md](SETUP.md)).

---

## Part 4 — Build the APK

### Step 4.1: Prepare the mobile `.env`

In `apps/mobile/.env`, change the API URL:

```env
EXPO_PUBLIC_API_URL=https://<your-Render-URL>
```

### Step 4.2: Install EAS and log in

Create a free account at **expo.dev** first. Then, in the terminal:

```powershell
npm install -g eas-cli
eas login
```

### Step 4.3: Link the project

```powershell
cd C:\Users\Sisa\Documents\BluForce\apps\mobile
eas init
```

Answer `Y` to the questions. This puts the `projectId` in `app.json`.

### Step 4.4: Add the environment variables

Replace each `<...>` with the real value:

```powershell
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "<Supabase URL>" --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<anon key>" --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_API_URL --value "https://<your-Render-URL>" --visibility plaintext
```

**Check:**

```powershell
eas env:list --environment preview
```

You should see three.

### Step 4.5: Build

```powershell
eas build -p android --profile preview
```

- When asked about the **Android keystore**, choose **Generate new keystore**.
- It runs in the cloud and takes about 15 to 30 minutes. You can close the terminal and follow progress at expo.dev → Builds.
- At the end you get a link and a QR code for the APK.

### Step 4.6: Install on the phone

1. Open the link on your phone (or scan the QR).
2. Download the APK.
3. When told **Install unknown apps**, allow it for the browser you used.
4. Install and open.

---

## Part 5 — Testing

1. **Wake the API first.** Open `https://<Render-URL>/health` in the browser and wait for `ok`. If you skip this, the app looks broken on first open.
2. Open the app and create an account.
3. Create a second account for the Pro, and follow the test flow in Part 8 of [SETUP.md](SETUP.md).

---

## URL summary

| Where | Value | Used in |
|---|---|---|
| Render API | `https://bluforce-api….onrender.com` | `VITE_API_URL` (Vercel), `EXPO_PUBLIC_API_URL` (EAS and `.env`) |
| Vercel admin | `https://bluforce-….vercel.app` | `CORS_ORIGINS` (Render), Redirect URLs (Supabase) |

## Common problems

| Problem | Likely cause |
|---|---|
| Admin: "Can't reach the API" | Wrong `VITE_API_URL`, or the API is still asleep. After changing a Vercel env var, **Redeploy** the admin because the value is baked into the build. |
| Admin: CORS error in the console | The Vercel URL is missing from `CORS_ORIGINS` |
| Admin login: redirect error | Missing from the Supabase Redirect URLs |
| App: "Network request failed" | Wrong `EXPO_PUBLIC_API_URL`, or the API is asleep |
| App: blank screen or Supabase error | The EAS env vars were not set before the build. Add them and rebuild. |
| Changed an env var in EAS | You need a new build. An installed app does not change. |

## Notes

- **Render free plan:** the API sleeps after 15 minutes without requests, so the first request is slow. Background jobs (offer expiry, auto-confirm) do not run while it sleeps. Fine for testing, not for real use.
- **Before launch:** set `NODE_ENV=production`, `PAYMENTS_PROVIDER=paymongo` and add the PayMongo keys. See the production checklist in the [README](../README.md).
