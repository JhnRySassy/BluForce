/** Marketplace defaults. Live values come from the `platform_settings` table; these are the fallbacks. */
export const DEFAULT_SETTINGS = {
  /** Platform fee in basis points of the job price (1500 = 15%). */
  platformFeeBps: 1500,
  /** Flat customer service fee per booking, in centavos (₱199). */
  serviceFeeCents: 19_900,
  /** Seconds a pro has to accept a job request (P3). */
  acceptWindowSeconds: 60,
  /** How far from the job pros are offered requests. */
  matchingRadiusKm: 10,
  /** Max pros a request is offered to, one after another, before it expires. */
  maxOffersPerBooking: 5,
  /** Late cancellation fee in centavos, charged when cancelling inside the window below. */
  lateCancelFeeCents: 10_000,
  lateCancelWindowMinutes: 60,
  /** Minutes a pro waits before a no-show fee can be charged. */
  noShowWaitMinutes: 30,
  /** Hours after AWAITING_CONFIRMATION before a job auto-completes. */
  autoConfirmHours: 24,
  /** Minimum balance a pro can cash out, in centavos. */
  minCashOutCents: 50_000,
  /** Cash jobs: once a pro owes BLUFORCE this much (centavos), they stop getting cash jobs until they pay. */
  dueLimitCents: 150_000,
  /** Cash jobs: days a due can stay unpaid before the pro stops getting cash jobs. */
  dueMaxDays: 7,
} as const;

export type PlatformSettings = { -readonly [K in keyof typeof DEFAULT_SETTINGS]: number };

export const CURRENCY = "PHP" as const;
