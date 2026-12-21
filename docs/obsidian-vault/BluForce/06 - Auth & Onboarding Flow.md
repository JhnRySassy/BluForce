---
title: Auth & Onboarding Flow
tags: [bluforce, auth, otp, onboarding, flow]
decided: 2026-12-15
---

# 06 — Auth & Onboarding Flow

Back to [[00 - Index (Read First)]] · Related: [[10 - Security]], [[11 - Deferred Paid Services (Testing Mode)]], [[05 - Screen ID Scheme]]

The screens already exist in the design; this is the **intended flow** to implement/match.

## New user
```
A1 Splash ("Get started") → A2 Onboarding → A3 mobile number ONLY → A4 OTP
 → A4b role → A4c permissions → A5 name + email (email optional)
 → A5b password (own screen, progress bar) → A6 location → B1 Home
```
**If role = Pro (A4b):** after A5b go straight to **P0** (Pro welcome). **Skip A6 location** — work areas are chosen after the application is Approved. A4c still appears because pros need location for navigation.

## Existing user
A1 has a **"Log in"** button → **A3c** (email OR number + password) → OTP **only on a NEW device** → B1. Skips A2 onboarding.

## Rules & decisions
- **Password screen (A5b):** live checklist turning green — ≥ 8 chars, upper + lower case, a number, a special character. "Show password" toggle. Match indicator on Confirm password.
- **OTP only on new devices**, with **"Remember this device"** (skip OTP for several days). Face ID / fingerprint comes later. Reason: saves SMS (Semaphore) cost.
- **Mask the number** on OTP when login was by email: `We sent a code to +63 917 ••• 4567`.
- **Phone number is the account key.** Every account has a verified number (OTP goes there even for email login). Email is optional at A5.
- **Google / Apple sign-in:** remove for now, or add a "Verify your mobile number" step (they have no number).
- **OTP screen states:** 60 s resend countdown, wrong-code and expired-code messages, "Change number".

## Testing-mode exception (updated 2026-12-15)
**A3 keeps BOTH tabs — Mobile number / Email** — because SMS (Semaphore) isn't integrated yet; the user tests with email codes. The design file BF-SignIn already has both tabs.

## Where it's implemented
- `apps/mobile/app/(auth)/` — `sign-in.tsx`, `log-in.tsx`, `otp.tsx`, `create-account.tsx`, `forgot.tsx`, `index.tsx`, `onboarding-intro.tsx`
- `apps/mobile/app/onboarding/` — `password.tsx`, `permissions.tsx`, `location.tsx`, `setup.tsx`, `index.tsx`
- `apps/mobile/app/verify-device.tsx`, `mfa.tsx`, `security.tsx`, `reset-password.tsx`
- `apps/mobile/src/lib/deviceTrust.ts` (remember-this-device), `password.ts` (rules), `mask.ts`, `phone.ts`
- `apps/mobile/src/screens/OtpView.tsx`, `PasswordForm.tsx`; `providers/AuthProvider.tsx`, `OnboardingContext.tsx`
- API: `AuthAdmin.ts`, `TokenVerifier.ts`, `services/account/DeviceService.ts`; table `user_devices`.

## Why
Shorter sign-up completes better · SMS costs money · the phone number is the identity anchor.

## How to apply
Before changing auth, compare current `apps/mobile/app/(auth)/*`, `onboarding/*` and the API auth code against this note.
