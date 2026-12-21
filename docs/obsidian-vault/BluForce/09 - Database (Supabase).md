---
title: Database (Supabase)
tags: [bluforce, database, supabase, postgres]
---

# 09 — Database (Supabase)

Back to [[00 - Index (Read First)]] · Security: [[10 - Security]]

PostgreSQL on Supabase. Migrations in `supabase/migrations/` (apply with `npx supabase db push --remote`); seed in `supabase/seed.sql`.

## Migrations (chronological)
| File | Adds |
|---|---|
| `20261209000001_init.sql` | Core schema |
| `20261210000001_app_screens.sql` | Wallet/payment methods, favorites, emergency contacts, trusted devices, support chat, referrals, pro home base & travel radius, vacation mode, breaks, before/after photos, checklists, service groups (7 category tiles). Only adds tables/columns |
| `20261211000001_cash_due.sql` | Cash-due tracking (`due_payments`, `pro_due_ledger`) |
| `20261216000001_security_hardening.sql` | Security hardening |
| `20261216000002_chat_reads.sql` | `chat_reads` (read receipts) |
| `20261218000001_service_checklist.sql` | Per-service checklists |
| `20261218000002_booking_hardening.sql` | Booking hardening |

## Tables
- **People:** `profiles`, `addresses`, `admin_members`, `user_devices`, `emergency_contacts`, `favorite_pros`, `push_tokens`
- **Catalog:** `service_areas`, `service_categories`, `services`, `platform_settings`, `promos`, `promo_redemptions`, `coverage_waitlist`
- **Pros:** `pro_profiles`, `pro_documents`, `pro_services`, `pro_service_areas`, `pro_availability`, `payout_accounts`
- **Bookings:** `bookings`, `booking_events`, `booking_offers`, `extra_work_requests`, `reschedule_requests`, `messages`, `chat_reads`, `reviews`, `disputes`
- **Money:** `payments`, `refunds`, `earnings_ledger`, `payouts`, `wallet_credits`, `payment_methods`, `referrals`, `due_payments`, `pro_due_ledger`
- **Platform:** `notifications`, `support_messages`, `audit_logs`

## Enums
`booking_status` · `verification_status` (draft, submitted, in_review, approved, action_needed, rejected, suspended) · `document_type` (government_id, selfie, nbi_clearance, certificate) · `review_status` (pending, approved, rejected) · `admin_role` (admin, ops, verifier, support, finance) · `payment_status` · `payout_status` · `offer_status` (pending, accepted, declined, expired, cancelled) · `dispute_type` · `profile_status` (active, deactivated, deletion_requested).

## Rules
- RLS is enabled on all tables; it limits what clients can read through Realtime. **Writes go through the API (service role).**
- New schema changes = **new migration file** with the next timestamp. Don't edit applied migrations.
- Status changes only via `transition_booking()`.
- Storage buckets are private; uploads use short-lived signed URLs scoped to the user's folder.
- Make yourself first admin by inserting into `admin_members` (see README §5).
