---
title: Security
tags: [bluforce, security, auth, mfa, encryption]
---

# 10 — Security

Back to [[00 - Index (Read First)]] · Auth flow: [[06 - Auth & Onboarding Flow]] · What is deferred: [[11 - Deferred Paid Services (Testing Mode)]]

- **Auth:** Supabase Auth — email + code/link, phone + SMS code, password recovery, optional TOTP for users. **Admins must use TOTP**: API rejects admin calls without an `aal2` session when `ADMIN_REQUIRE_MFA=true` (enforced in production; Render config keeps it `true`).
- **Sessions:** stored in iOS Keychain / Android Keystore via `expo-secure-store` (`ChunkedSecureStorage`, chunked to fit limits); tokens refresh only while the app is foregrounded. Users can sign out of all devices; admins can force it.
- **Authorization:** API checks ownership on every booking/job route and role permissions on every admin route. Hidden admin buttons are cosmetic — the API enforces.
- **Secrets:** the **service role key exists only in the API**. Never in admin or mobile. `DATA_ENCRYPTION_KEY` (32-byte base64) encrypts payout account numbers — losing it makes saved payout accounts unreadable; back it up.
- **Files:** private buckets, signed upload URLs, admins view documents through signed links.
- **Abuse controls:** rate limiting, Helmet, strict CORS (`CORS_ORIGINS`), PayMongo webhook HMAC signature with timestamp window, `ChatRedactor` for phone numbers/links, review moderation (`ReviewModerator`).
- **Audit:** every admin action → `audit_logs`, shown in Settings & team → Audit log (`AuditService`).
- **Startup guards:** API refuses to start in production with MFA off, mock payments, or no encryption key.
- **Account deletion:** `deletion_requested` profile status, processed by a background job.

## Deferred security items (not dropped)
New-device OTP enforcement, email verification, webhook/refund race checks depend on paid services — see [[11 - Deferred Paid Services (Testing Mode)]]. Re-surface before launch.
