# BLUFORCE — design-match update (Customer + Pro apps)

Every Customer and Pro screen is now rebuilt to match the BLUFORCE design file 1:1
(same colors, fonts, spacing, copy and flow). Each screen's file starts with a comment that names its
design artboard, e.g. `/** P3 · New request … (BF-T-Request) */`.

Structure stays the same as the repo: screens are functional components + hooks; everything that talks to the
API, storage or payments is a class (`src/services/*`, `BookingDraft`, API services/repositories).

## 1. Copy the files

Unzip at the **root of the repo** (the folder that has `apps/`, `packages/`, `supabase/`). Allow it to replace files.

## 2. Delete these old files

They were replaced by new screens and will break the build if left in place:

```
rm "apps/mobile/app/(customer)/address-new.tsx"
rm "apps/mobile/app/(customer)/book/[serviceId].tsx"
rm "apps/mobile/app/pro/(tabs)/inbox.tsx"
rm "apps/mobile/app/pro/(tabs)/index.tsx"
rm "apps/mobile/app/pro/(tabs)/settings.tsx"
rm "apps/mobile/app/pro/areas.tsx"
rm "apps/mobile/src/components/ChatScreen.tsx"
rm "apps/mobile/src/components/InboxScreen.tsx"
rm "apps/mobile/src/components/pro.tsx"
rm "apps/mobile/src/components/status.ts"
rm "apps/mobile/src/hooks/useApplication.ts"
rm "apps/mobile/src/hooks/useDocUpload.ts"
rm "apps/mobile/src/hooks/useProSettings.ts"
```

(PowerShell: `Remove-Item -LiteralPath "<path>"` for each line.)

## 3. Run the new database migration

```bash
npx supabase db push --remote
```

This applies `supabase/migrations/20261210000001_app_screens.sql` (wallet/payment methods, favorites, emergency
contacts, trusted devices, support chat, referrals, pro home base & travel radius, vacation mode, breaks,
before/after photos, checklists, service groups for the 7 category tiles, …). It only adds tables/columns.

## 4. Install packages and rebuild shared

```bash
npm install
cd apps/mobile && npm install      # adds expo-print + expo-sharing (PDF receipts)
cd ../.. && npm run build:shared
```

## 5. New environment variables

`apps/api/.env`
```
CALL_MODE=hotline            # calls go through the BLUFORCE hotline so numbers stay private (direct = testing)
SUPPORT_PHONE=+63280000000
```

`apps/mobile/.env`
```
EXPO_PUBLIC_PAYMONGO_PUBLIC_KEY=      # pk_… — enables "Add card" in Wallet (cards are tokenized on the phone)
EXPO_PUBLIC_ORIENTATION_VIDEO_URL=    # optional, Pro orientation video
```

## 6. Check it

```bash
npm run typecheck
npm test
npm run dev:api
npm run dev:mobile
```

## What's in this update

- **Customer app**: splash/intro/sign-in/OTP, role + permissions + location onboarding, Home, Smart search,
  Categories, Service details, Find a pro, Pro profile & reviews, 4-step booking, Promos, Matching / No pro,
  Confirmed, Live tracking, Chat, Call sheet, Safety center, In progress, Done, Receipt (PDF), Rate, Report,
  Booking details, Cancel / Cancelled / Rescheduled, Bookings, Inbox, Notifications, Me, Edit profile,
  Wallet, Add payment method, Saved addresses, Language, Privacy & security, Trusted devices, Delete account,
  Help center / topic / article, Support chat, Refer & earn, Favorite pros, Log out.
- **Pro app**: Welcome, Get-verified checklist, Government ID, NBI, Skills & certificates, Orientation, Quiz,
  Pending, Needs a fix, Verified; Home (online toggle, live request, schedule, hot zone), Job request with
  60-second countdown + decline sheet + expired, Accepted, Jobs, Upcoming job, Time-change request, Cancel job,
  Active job (on the way → arrived → start code → finish), Arrived (before photos), Extra work, Complete
  (after photos + checklist), Rate customer, Report an issue, Earnings (today/week/month chart), Job earnings,
  Cash out (+ done), Payout history, Me, Public profile (+ preview as customer), Availability, Service area,
  My rates, Payout method, Add bank, Reviews (with replies), Documents, Notification settings, Help, Pro standards,
  Safety, Notifications, Log out (with "Go offline instead").
- **API**: new endpoints for wallet, payment methods, favorites, referrals, devices, emergency contacts,
  support chat, preferences, pro dashboard/settings/home base/availability, job earnings, before photos,
  decline reasons, masked calls (CallBridge). Job requests now include the customer's name and rating
  (the street address stays hidden until the pro accepts).
