import type {
  AdminRole,
  BookingDTO,
  VerificationStatus,
} from "@bluforce/shared";
export type {
  ApplicationDTO,
  BookingDTO,
  DisputeDTO,
  Paged,
  ProfileDTO,
  ServiceDTO,
} from "@bluforce/shared";

/** Admin-only response shapes (mirror apps/api/src/services/admin/*). */
export interface PageOf<T> {
  items: T[];
  total: number;
  page?: number;
  pageSize?: number;
}
export interface AdminMe {
  id: string;
  fullName: string | null;
  email: string | null;
  adminRole: AdminRole;
}
export interface Overview {
  bookings: number;
  byStatus: Record<string, number>;
  gmvCents: number;
  serviceFeeCents: number;
  platformFeeCents: number;
  revenueCents: number;
  cashDueOwedCents: number;
  cashDueCollectedCents: number;
  /** Daily (or hourly for "today") buckets plus the equal-length window before. */
  trend: {
    previous: { bookings: number; gmvCents: number; revenueCents: number };
    series: {
      label: string;
      bookings: number;
      gmvCents: number;
      revenueCents: number;
    }[];
  };
  needsAttention: {
    applicationsWaiting: number;
    openDisputes: number;
    unmatchedOver10Min: number;
    payoutsToApproveCents: number;
    payoutsToApproveCount: number;
  };
}
export interface ProDue {
  proId: string;
  proName: string | null;
  phone: string | null;
  owedCents: number;
  cashJobs: number;
  oldestAt: string | null;
}
export interface AdminPayment {
  id: string;
  bookingId?: string;
  purpose: string;
  method: string;
  provider: string;
  amountCents: number;
  refundedCents: number;
  status: string;
  createdAt: string;
  failureReason?: string | null;
}
export interface BookingDetail extends BookingDTO {
  messages: { id: string; senderId: string; body: string; createdAt: string }[];
  payments: AdminPayment[];
}
export interface QueueItem {
  proId: string;
  fullName: string | null;
  status: VerificationStatus;
  submittedAt: string | null;
  quizScore: number | null;
}
export interface ProRow {
  id: string;
  fullName: string | null;
  phone: string | null;
  status: VerificationStatus;
  isOnline: boolean;
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
  acceptanceRate: number | null;
  suspendedUntil: string | null;
  warnings: number;
}
export interface ProDetail {
  userId: string;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  verificationStatus: VerificationStatus;
  bio: string | null;
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
  warnings: number;
  suspendedUntil: string | null;
  suspensionReason: string | null;
  createdAt: string;
  documents: { type: string; status: string; expiresAt: string | null }[];
  balance: { availableCents: number; pendingCents: number };
  earnedThisMonthCents: number;
  payoutAccount: { type: string; last4: string; accountName: string } | null;
}
export interface CustomerRow {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  bookings: number;
  createdAt: string;
}
export interface CustomerDetail {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  status: string;
  createdAt: string;
  creditsCents: number;
  bookingCount: number;
  bookings: {
    id: string;
    code: string;
    status: string;
    totalCents: number;
    createdAt: string;
  }[];
}
export interface Refund {
  id: string;
  paymentId: string;
  amountCents: number;
  reason: string;
  status: string;
  createdAt: string;
}
export interface Payout {
  id: string;
  proId: string;
  amountCents: number;
  status: string;
  method: string;
  holdReason: string | null;
  createdAt: string;
}
export interface Area {
  id: string;
  name: string;
  city: string;
  radiusKm: number;
  isActive: boolean;
}
export interface Category {
  id: string;
  slug: string;
  name: string;
}
export interface Promo {
  id: string;
  code: string;
  description: string;
  kind: "fixed" | "percent";
  value: number;
  maxDiscountCents: number | null;
  minSpendCents: number | null;
  maxRedemptions: number | null;
  perUserLimit: number;
  newCustomersOnly: boolean;
  startsAt: string;
  endsAt: string | null;
  isActive: boolean;
}
export interface Review {
  id: string;
  bookingId: string;
  direction: string;
  rating: number;
  comment: string | null;
  status: string;
  flagReason: string | null;
  createdAt: string;
}
export interface Member {
  userId: string;
  role: AdminRole;
  fullName: string | null;
  email: string | null;
  createdAt: string;
}
export interface AuditEntry {
  id: number;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}
export type Settings = Record<
  | "platformFeeBps"
  | "serviceFeeCents"
  | "acceptWindowSeconds"
  | "matchingRadiusKm"
  | "maxOffersPerBooking"
  | "lateCancelFeeCents"
  | "lateCancelWindowMinutes"
  | "noShowWaitMinutes"
  | "autoConfirmHours"
  | "minCashOutCents"
  | "dueLimitCents"
  | "dueMaxDays",
  number
>;
