# BLUFORCE architecture

```
 Mobile app (Expo)          Admin web (Vite)
   Customer │ Pro                 │
        │   │                     │      Supabase Auth  ← sign-in, email/phone codes, MFA (TOTP)
        └───┴──── HTTPS + JWT ────┤      Supabase Realtime ← live booking / chat / offer updates (RLS-filtered)
                                  ▼      Supabase Storage  ← signed upload URLs only
                         Express API (Node)
          routes → services → repositories → Supabase Postgres (service role)
                     │
                     └── providers: PayMongo · Expo push · Semaphore SMS · Resend email
```

**Rule of thumb:** clients read live data through Realtime (filtered by Row Level Security), but **every write goes through the API**. The API owns validation (Zod), permissions, money and the booking state machine, and records an audit log for admin actions.

## Packages

### `packages/shared` — the domain both sides agree on
| Module | What it holds |
|---|---|
| `booking.ts` | `BookingStatus`, the allowed `TRANSITIONS` table, and `BookingStateMachine` (`can`, `assert`, `isTerminal`, `customerCanCancel`) |
| `money.ts` | `Money` value object — integer centavos only, immutable, `percent(bps)`, `format()` |
| `pricing.ts` | `PricingCalculator` — quote (job price, service fee, promo, credits, platform fee, pro earnings) and extra-work splits |
| `roles.ts` | Admin roles → permissions (`roleCan`) |
| `schemas.ts` | Zod request contracts used by the API *and* by forms in the apps |
| `types.ts` | Response DTOs |

Because the state machine and pricing live here, the API, admin and app can never disagree on what a status means or how a price is computed.

### `apps/api` — layered, object-oriented
```
http/routes/*        thin Express routers: parse(Zod) → call a service → JSON
services/*           business rules (classes), depend only on interfaces
repositories/*       I*Repository interfaces + Supabase implementations
providers/*          swappable adapters for payments, payouts, notifications, storage
auth/*               token verification + Supabase admin auth
core/*               errors, logger, clock, event bus, field encryption, geo
container.ts         composition root — builds everything once and wires it together
```

## How the OOP requirements are met

| Principle | Where |
|---|---|
| **Encapsulation** | `Money` hides its centavo integer and only exposes safe operations. `FieldCipher` hides AES-256-GCM details; callers only `encrypt`/`decrypt`. `BookingStateMachine` keeps the transition table private. Repositories hide SQL/snake_case behind camelCase domain records. |
| **Abstraction** | Services depend on `IBookingRepository`, `IPaymentRepository`, etc., never on Supabase. Abstract `PaymentProvider`, `PayoutProvider`, `NotificationChannel`, `TokenVerifier`. |
| **Inheritance** | `SupabaseRepository` base class (row mapping, error unwrapping, paging) extended by every repository. `AppError` → `ValidationError`, `NotFoundError`, `ConflictError`, `BusinessRuleError`, … mapped to HTTP codes in one place. |
| **Polymorphism** | `PaymentProviderRegistry` picks `PayMongoProvider`, `CashPaymentProvider` or `MockPaymentProvider` by method; services call `charge()`/`refund()` without knowing which. Notifications fan out to `ExpoPushChannel`, `SemaphoreSmsChannel`, `ResendEmailChannel` or `LogChannel` through one interface. `JwksTokenVerifier` vs `SecretTokenVerifier`. `SystemClock` vs `FixedClock` in tests. |
| **Single responsibility** | e.g. `MatchingService` only dispatches offers; `SettlementService` only writes the ledger; `BookingPresenter` only shapes DTOs; `ReviewModerator` only flags text. |
| **Open/closed** | Add GrabPay or a bank-transfer payout by writing a new provider class and registering it in `container.ts` — no service changes. Same for a new notification channel or template. |
| **Liskov** | Every provider/repository implementation honours its interface contract; the in-memory fakes in `test/fakes.ts` are drop-in replacements used by the booking-flow tests. |
| **Interface segregation** | Small repository interfaces per aggregate (`IOfferRepository`, `ILedgerRepository`, `IPromoRepository`…) instead of one big data-access object. |
| **Dependency inversion / DI** | Constructors receive interfaces; `Container` is the only place that knows concrete classes. Tests construct services with fakes and a `FixedClock`. |
| **Repository pattern** | `repositories/interfaces.ts` + `Supabase*Repository` classes. |
| **Service layer** | `services/*` and `services/admin/*`. Routers contain no business logic. |
| **Observer** | `EventBus` decouples services: `payment.succeeded` → start matching, `booking.completed` → settle, `booking.expired` → refund and release promo/credits. This also prevents circular dependencies. |

React UIs use **functional components and hooks** (as required). OOP is still used where it pays off on the client: `ApiClient` (typed REST client), `ChunkedSecureStorage` (keychain-backed session storage), and the shared domain classes.

## Booking lifecycle

```
REQUESTED → MATCHING → ACCEPTED → EN_ROUTE → ARRIVED → IN_PROGRESS ⇄ EXTRA_WORK_PENDING
                │          │                              │
                │          └→ RESCHEDULE_REQUESTED ↺       └→ AWAITING_CONFIRMATION → COMPLETED → PAID
                └→ EXPIRED (no pro in 5 offers → full refund)
any active state → CANCELLED | DISPUTED
```

- **Matching:** offers go to one pro at a time (nearest, best-rated, in the area, offering the service), each with a 60-second window, up to 5 pros. A scheduler expires offers every 5 seconds.
- **Start code:** the customer sees a random 4-digit code; the pro must enter it to start, proving they're on site.
- **Extra work:** the pro proposes, the customer approves in the app, and a separate charge is created.
- **Completion:** the customer confirms (or it auto-confirms after 24 h), then `SettlementService` writes ledger entries and the earnings are available right away. Pros cash out from the app (minimum ₱500) and finance approves each payout in the admin.
- **Every status change** goes through the `transition_booking` SQL function, a compare-and-set that also writes `booking_events`. Two people tapping at once can't corrupt a booking.

## Money

- All amounts are **integer centavos**. No floats anywhere in money paths.
- Platform fee 15 % of the job price (configurable), service fee ₱199 (configurable) — both in **Settings & team**.
- **Promos and credits are funded by BLUFORCE**: they reduce what the customer pays, never what the pro earns.
- **Cash jobs:** the pro collects the total; the ledger records their earnings and subtracts the cash collected, so the platform fee comes out of their balance.
- Refunds go back through the original provider. Partial refunds are supported from bookings and dispute resolutions.

## Security

- **Auth:** Supabase Auth with email + verification code/link, phone + SMS code, password recovery, and optional TOTP for users. **Admins must use TOTP**: the API rejects admin calls without an `aal2` session when `ADMIN_REQUIRE_MFA=true` (enforced in production).
- **Sessions:** mobile sessions live in the iOS Keychain / Android Keystore via `expo-secure-store` (chunked to fit size limits); tokens refresh only while the app is in the foreground. Users can sign out of every device; admins can force it.
- **Authorization:** the API checks ownership on every booking/job route and role permissions on every admin route. RLS on all tables limits what clients can read through Realtime.
- **Secrets:** the service role key exists only in the API. Payout account numbers are encrypted with AES-256-GCM; only the last 4 digits are ever returned.
- **Files:** documents and photos are in private buckets; uploads use short-lived signed URLs scoped to the user's folder, and admins view documents through signed links.
- **Abuse:** rate limiting, Helmet headers, strict CORS, PayMongo webhook signature verification (HMAC with a timestamp window), in-chat filtering of phone numbers/links, and review moderation.
- **Audit:** every admin action is written to `audit_logs` and shown in **Settings & team → Audit log**.

## Mobile app structure (Expo Router)

Every screen is built 1:1 from the BLUFORCE design file (artboard ids in each file's doc comment, e.g. `/** I4 · Wallet & payment (BF-Wallet) */`).
UI stays functional components + hooks; everything that talks to the outside world is a class.

```
app/_layout.tsx              fonts, providers, auth guards (Stack.Protected)
app/(auth)/                  A1 splash, A2 intro, A3 sign-in, A4 OTP (+ email, sign-up, forgot)
app/onboarding/              A5 role, permissions, setup, A6 location
app/(customer)/(tabs)/       B1 home · I1 bookings · I2 inbox · I3 me   (NavIsland, search orb → B2)
app/(customer)/…             C categories, D service, E/F pros, G1–G4 booking, H1–H7 live job, I4–I14 account
app/pro/                     P0 welcome, P1 checklist (id, nbi, skills, payout, orientation, quiz), pending, rejected, approved
app/pro/(tabs)/              P2 home · jobs · P6 earnings · P7 me   (NavIsland, bolt orb → P3 request)
app/pro/…                    P3 request/accepted, P4 job/arrived/extra/upcoming/reschedule/cancel-job, P5 complete/rate-customer,
                             P6 earning/payouts/cash-out, P7 profile/availability/area/rates/payout/reviews/documents/…
src/design/                  tokens.ts (colors, fonts), kit.tsx (T, Btn, Card, In, Sheet…), Icon.tsx, NavIsland.tsx, MapArt.tsx, pro.tsx
src/services/                ApiClient-backed classes: CatalogService, BookingService, AccountService, ProService,
                             PhotoService, PayMongoTokenizer — one instance each in services/index.ts
src/booking/                 BookingDraft (immutable value object) + BookingFlowProvider shared by D → G4
src/screens/                 views shared by both apps: ChatView, CallSheetView, SafetyView, NotificationsView, SupportView, LogoutView
src/components/ui.tsx        legacy primitives for code-only screens (email/MFA/security…), restyled on the same tokens
```

The guard decides what's reachable: signed-out users only see auth screens; pros who aren't approved only see the verification flow (and land on Pending after submitting); approved pros see the work tabs. Switching between Customer and Pro mode swaps the route group and the theme (light ↔ dark).

## Admin web structure

`src/auth` handles sign-in, first-time TOTP enrolment (QR code), the code challenge and password reset. `src/pages` has one page per dashboard section (W1–W11): Overview, Bookings (+ detail with cancel/refund/reassign), Disputes, Pro verification, Pros, Customers, Payments & payouts, Services & areas, Promos, Reviews, Settings & team (rules, team roles, audit log). Navigation items and action buttons are hidden when the signed-in role lacks the permission; the API enforces it regardless.

## Testing

- `packages/shared`: state machine, money and pricing tests.
- `apps/api/test/booking-flow.test.ts`: end-to-end service tests on in-memory repositories — cash booking with extra work through to PAID, expired booking refund, late-cancel fee, out-of-area rejection.
- `apps/api/test/providers.test.ts`: PayMongo signature verification, review moderation, field encryption.
