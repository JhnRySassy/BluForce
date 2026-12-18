import type { BookingStatus } from "./booking";
import type { AdminRole } from "./roles";

/** API response shapes (DTOs). Money is always integer centavos. */
export interface ApiError { error: { code: string; message: string; details?: unknown } }
export interface Paged<T> { items: T[]; page: number; pageSize: number; total: number }

export interface ProfileDTO {
  id: string; fullName: string | null; email: string | null; phone: string | null; avatarUrl: string | null;
  isCustomer: boolean; isPro: boolean; activeMode: "customer" | "pro";
  proStatus: VerificationStatus | null; adminRole: AdminRole | null; status: "active" | "deactivated" | "deletion_requested";
  referralCode?: string | null; createdAt?: string; preferences?: PreferencesDTO;
}
export interface PreferencesDTO {
  language: "en" | "fil" | "ceb";
  shareLiveLocation: boolean; personalizedOffers: boolean; marketing: boolean; readReceipts: boolean;
  notifyJobRequests: boolean; notifyMessages: boolean; notifyPayouts: boolean; notifyReminders: boolean; notifyNews: boolean;
}
export type VerificationStatus = "draft" | "submitted" | "in_review" | "approved" | "action_needed" | "rejected" | "suspended";

export interface AddressDTO { id: string; label: string; line1: string; city: string; lat: number; lng: number; notes: string | null; isDefault: boolean }
export interface CategoryDTO { id: string; slug: string; name: string; services: ServiceDTO[] }
export interface ServiceDTO { id: string; categoryId: string; slug: string; name: string; description: string; inclusions: string[]; checklist?: string[]; basePriceCents: number | null; priceUnit: "job" | "unit" | "hour"; estDuration: string; isActive: boolean; variants?: string[]; group?: string }
/** D · Service details with its rating, bookings and a recent review. */
export interface ServiceDetailDTO extends ServiceDTO {
  ratingAvg: number; ratingCount: number; bookings: number;
  review: { authorName: string; city: string | null; rating: number; comment: string; createdAt: string } | null;
}

export interface ProCardDTO {
  id: string; fullName: string; avatarUrl: string | null; specialty: string; verified: boolean;
  ratingAvg: number; ratingCount: number; completedJobs: number; distanceKm: number | null; isOnline: boolean; priceCents: number | null;
  yearsExperience?: number | null;
}
export interface ProProfileDTO extends ProCardDTO {
  bio: string | null; yearsExperience: number | null; skills: string[]; areas: string[];
  certifications: { type: string; status: string; expiresAt: string | null }[];
  reviews: ReviewDTO[];
  onTimeRate?: number | null; memberSince?: string; city?: string | null; workPhotos?: string[];
  rates?: { serviceId: string; serviceName: string; priceCents: number; priceUnit: "job" | "unit" | "hour" }[];
  checks?: { governmentId: boolean; nbiValidUntil: string | null; skillsPassed: boolean };
  distribution?: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface PriceDTO { jobPriceCents: number; serviceFeeCents: number; discountCents: number; creditsAppliedCents: number; totalCents: number; platformFeeCents: number; proEarningsCents: number }

export interface BookingDTO {
  id: string; code: string; status: BookingStatus; service: { id: string; name: string; checklist?: string[] };
  customer: { id: string; fullName: string | null; avatarUrl: string | null };
  pro: { id: string; fullName: string | null; avatarUrl: string | null; ratingAvg: number | null } | null;
  address: { label: string; line1: string; city: string; lat: number; lng: number };
  description: string; quantity: number; scheduledAt: string | null; createdAt: string;
  price: PriceDTO; paymentMethod: string; paymentStatus: string | null;
  /** Shown to the customer only; the pro enters it on arrival (P4c). */
  startCode?: string;
  extraWork: { id: string; description: string; amountCents: number; status: "pending" | "approved" | "declined"; note?: string | null; photoUrl?: string | null }[];
  variant?: string | null;
  /** Signed photo links (job photos from G1, before/after from the pro). Detail views only. */
  photos?: { job: string[]; before: string[]; after: string[] };
  checklist?: string[];
  /** Whether the viewer already left a rating for this booking. */
  rated?: boolean;
  /** Customer's average rating from pros (shown to the pro on P3). */
  customerRating?: number | null;
  proSpecialty?: string | null;
  /** H1 · Live tracking: distance and a rough ETA from the pro’s last known position. */
  tracking?: { distanceKm: number; etaMinutes: number; updatedAt: string | null } | null;
  reschedule: { proposedAt: string; status: string } | null;
  events: { toStatus: BookingStatus; at: string; note: string | null }[];
}

export interface OfferDTO { id: string; bookingId: string; expiresAt: string; booking: Pick<BookingDTO, "code" | "service" | "address" | "description" | "scheduledAt" | "quantity"> & { proEarningsCents: number; distanceKm: number | null; customerName?: string | null; customerRating?: number | null; variant?: string | null } }
export interface MessageDTO { id: string; bookingId: string; senderId: string; body: string; createdAt: string }
export interface ReviewDTO { id: string; authorName: string; rating: number; comment: string | null; reply: string | null; createdAt: string; tags?: string[]; serviceName?: string | null; hasPhotos?: boolean }
export interface ReviewsSummaryDTO { avg: number; count: number; distribution: Record<1 | 2 | 3 | 4 | 5, number>; items: ReviewDTO[]; total: number }
export interface NotificationDTO { id: string; kind: string; title: string; body: string; data: Record<string, unknown>; readAt: string | null; createdAt: string }

export interface EarningsDTO {
  availableCents: number; pendingCents: number; todayCents: number; weekCents: number; jobs: { bookingId: string; code: string; amountCents: number; at: string }[];
  periods?: Record<"today" | "week" | "month", { totalCents: number; jobs: number; changePct: number | null; bars: { label: string; cents: number }[] }>;
  /** `cash: true` = earnings the pro already holds in cash; they are not in the wallet. */
  recent?: { id: string; kind: string; title: string; subtitle: string; amountCents: number; at: string; bookingId: string | null; cash?: boolean }[];
  payoutMethod?: { type: "gcash" | "bank"; last4: string; bankName: string | null } | null;
  minCashOutCents?: number;
  due?: DueDTO;
}
/** What a pro owes BLUFORCE from cash jobs (platform fee + service fee), separate from the wallet. */
export interface DueDTO {
  dueCents: number; limitCents: number; maxDays: number;
  /** When the current unpaid due started; null when nothing is owed. */
  dueSince: string | null;
  /** Last day to pay before cash jobs pause; null when nothing is owed. */
  payBy: string | null;
  /** True when the pro gets online jobs only until the due is paid. */
  cashPaused: boolean;
  pausedReason: "limit" | "overdue" | null;
  /** A started GCash / bank payment still waiting for the gateway. */
  pendingPayment: { id: string; amountCents: number; checkoutUrl: string | null } | null;
  recent: { id: string; kind: "cash_job" | "offset" | "payment" | "adjustment"; title: string; amountCents: number; at: string; bookingId: string | null }[];
}
export interface JobEarningsDTO {
  bookingId: string; code: string; serviceName: string; quantity: number; customerName: string | null; completedAt: string | null;
  lines: { label: string; cents: number }[]; jobTotalCents: number; platformFeeCents: number; platformFeeBps: number; tipCents: number; earnedCents: number; status: string;
  paid?: boolean;
  paymentMethod?: string;
  /** Cash jobs only: what the customer handed over, the service fee in it, and what goes back to BLUFORCE. */
  cash?: { collectedCents: number; serviceFeeCents: number; remitCents: number } | null;
}
export interface PayoutDTO { id: string; amountCents: number; status: "requested" | "approved" | "sent" | "failed" | "on_hold"; method: string; createdAt: string }

export interface ApplicationDTO {
  proId: string; fullName: string | null; status: VerificationStatus; submittedAt: string | null;
  documents: { id: string; type: string; status: string; url: string | null; expiresAt: string | null; note: string | null }[];
  orientationDone: boolean; quizScore: number | null; payoutAccountSet: boolean; skills: string[];
}
export interface DisputeDTO {
  id: string; type: "dispute" | "customer_report" | "pro_report" | "safety"; status: "open" | "resolved";
  bookingId: string; bookingCode: string; openedBy: string; reason: string; details: string;
  customerName: string | null; proName: string | null; holdCents: number; resolution: string | null; resolutionNote: string | null; createdAt: string;
}

// ---------- account extras ----------
export interface PaymentMethodDTO { id: string; type: "gcash" | "card" | "paymaya"; label: string; brand: string | null; last4: string; expMonth: number | null; expYear: number | null; isDefault: boolean }
export interface WalletDTO {
  creditsCents: number;
  methods: PaymentMethodDTO[];
  transactions: { id: string; title: string; subtitle: string; amountCents: number; at: string; method: string }[];
}
export interface PromoDTO { id: string; code: string; description: string; kind: "fixed" | "percent"; value: number; endsAt: string | null; serviceId: string | null }
export interface PromosDTO { promos: PromoDTO[]; creditsCents: number }
export interface ReferralDTO {
  code: string; rewardCents: number; friendRewardCents: number; joined: number; earnedCents: number;
  items: { id: string; name: string; status: "invited" | "joined" | "rewarded"; amountCents: number }[];
}
export interface DeviceDTO { id: string; name: string; platform: string; location: string | null; lastActiveAt: string; current: boolean }
export interface EmergencyContactDTO { id: string; name: string; relation: string; phone: string }
export interface ConversationDTO { bookingId: string; name: string; avatarUrl: string | null; lastMessage: string; at: string; mine: boolean; unread: boolean }
export interface SupportMessageDTO { id: string; fromSupport: boolean; body: string; createdAt: string }
export interface MeSummaryDTO { bookings: number; creditsCents: number; tier: "Member" | "Silver member" | "Gold member"; favorites: number; addresses: number; defaultMethod: string | null }

// ---------- pro extras ----------
export interface ProDashboardDTO {
  isOnline: boolean; verificationStatus: string; suspendedUntil: string | null; suspensionReason: string | null;
  todayEarningsCents: number; todayJobs: number; ratingAvg: number; ratingCount: number; completedJobs: number; acceptanceRate: number | null;
  availableBalanceCents: number; upcomingCount: number; travelRadiusKm: number; vacationMode: boolean;
  schedule: { id: string; at: string | null; serviceName: string; quantity: number; customerName: string | null; place: string; distanceKm: number | null; status: string }[];
  offer: { id: string; serviceName: string; distanceKm: number | null; expiresAt: string } | null;
  hotZone: { area: string; window: string } | null;
}
export interface ProSettingsDTO {
  bio: string | null; yearsExperience: number | null; avatarUrl: string | null; fullName: string | null;
  rates: { serviceId: string; serviceName: string; priceCents: number; priceUnit?: string }[];
  areas: { id: string; name: string; selected: boolean }[];
  availability: { weekday: number; startTime: string; endTime: string }[];
  payoutAccount: { type: "gcash" | "bank"; accountName: string; bankName: string | null; last4: string } | null;
  homeBase: { label: string | null; lat: number | null; lng: number | null }; travelRadiusKm: number; vacationMode: boolean;
  breakStart: string | null; breakEnd: string | null; skills: string[]; verification: { governmentId: string; nbi: string; skills: string };
}
export interface RulesDTO { serviceFeeCents: number; platformFeeBps: number; lateCancelFeeCents: number; lateCancelWindowMinutes: number; acceptWindowSeconds: number; minCashOutCents: number; noShowWaitMinutes: number; autoConfirmHours: number }
