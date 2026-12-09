import type { BookingStatus } from "./booking";
import type { AdminRole } from "./roles";

/** API response shapes (DTOs). Money is always integer centavos. */
export interface ApiError { error: { code: string; message: string; details?: unknown } }
export interface Paged<T> { items: T[]; page: number; pageSize: number; total: number }

export interface ProfileDTO {
  id: string; fullName: string | null; email: string | null; phone: string | null; avatarUrl: string | null;
  isCustomer: boolean; isPro: boolean; activeMode: "customer" | "pro";
  proStatus: VerificationStatus | null; adminRole: AdminRole | null; status: "active" | "deactivated" | "deletion_requested";
}
export type VerificationStatus = "draft" | "submitted" | "in_review" | "approved" | "action_needed" | "rejected" | "suspended";

export interface AddressDTO { id: string; label: string; line1: string; city: string; lat: number; lng: number; notes: string | null; isDefault: boolean }
export interface CategoryDTO { id: string; slug: string; name: string; services: ServiceDTO[] }
export interface ServiceDTO { id: string; categoryId: string; slug: string; name: string; description: string; inclusions: string[]; basePriceCents: number | null; priceUnit: "job" | "unit" | "hour"; estDuration: string; isActive: boolean }

export interface ProCardDTO {
  id: string; fullName: string; avatarUrl: string | null; specialty: string; verified: boolean;
  ratingAvg: number; ratingCount: number; completedJobs: number; distanceKm: number | null; isOnline: boolean; priceCents: number | null;
}
export interface ProProfileDTO extends ProCardDTO {
  bio: string | null; yearsExperience: number | null; skills: string[]; areas: string[];
  certifications: { type: string; status: string; expiresAt: string | null }[];
  reviews: ReviewDTO[];
}

export interface PriceDTO { jobPriceCents: number; serviceFeeCents: number; discountCents: number; creditsAppliedCents: number; totalCents: number; platformFeeCents: number; proEarningsCents: number }

export interface BookingDTO {
  id: string; code: string; status: BookingStatus; service: { id: string; name: string };
  customer: { id: string; fullName: string | null; avatarUrl: string | null };
  pro: { id: string; fullName: string | null; avatarUrl: string | null; ratingAvg: number | null } | null;
  address: { label: string; line1: string; city: string; lat: number; lng: number };
  description: string; quantity: number; scheduledAt: string | null; createdAt: string;
  price: PriceDTO; paymentMethod: string; paymentStatus: string | null;
  /** Shown to the customer only; the pro enters it on arrival (P4c). */
  startCode?: string;
  extraWork: { id: string; description: string; amountCents: number; status: "pending" | "approved" | "declined" }[];
  reschedule: { proposedAt: string; status: string } | null;
  events: { toStatus: BookingStatus; at: string; note: string | null }[];
}

export interface OfferDTO { id: string; bookingId: string; expiresAt: string; booking: Pick<BookingDTO, "code" | "service" | "address" | "description" | "scheduledAt" | "quantity"> & { proEarningsCents: number; distanceKm: number | null } }
export interface MessageDTO { id: string; bookingId: string; senderId: string; body: string; createdAt: string }
export interface ReviewDTO { id: string; authorName: string; rating: number; comment: string | null; reply: string | null; createdAt: string }
export interface NotificationDTO { id: string; kind: string; title: string; body: string; data: Record<string, unknown>; readAt: string | null; createdAt: string }

export interface EarningsDTO { availableCents: number; pendingCents: number; todayCents: number; weekCents: number; jobs: { bookingId: string; code: string; amountCents: number; at: string }[] }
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
