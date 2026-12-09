import type { AdminRole, BookingStatus, VerificationStatus } from "@bluforce/shared";

/** Persistence-agnostic records the services work with (camelCase, money in centavos). */
export interface Profile {
  id: string; fullName: string | null; email: string | null; phone: string | null; avatarUrl: string | null;
  isCustomer: boolean; isPro: boolean; activeMode: "customer" | "pro"; status: "active" | "deactivated" | "deletion_requested";
  deletionRequestedAt: string | null; createdAt: string;
}
export interface Address { id: string; userId: string; label: string; line1: string; city: string; lat: number; lng: number; notes: string | null; isDefault: boolean }
export interface Category { id: string; slug: string; name: string; sort: number }
export interface Service {
  id: string; categoryId: string; slug: string; name: string; description: string; inclusions: string[];
  basePriceCents: number | null; priceUnit: "job" | "unit" | "hour"; estDuration: string; isActive: boolean;
}
export interface ServiceArea { id: string; name: string; city: string; centerLat: number; centerLng: number; radiusKm: number; isActive: boolean }

export interface ProProfile {
  userId: string; verificationStatus: VerificationStatus; bio: string | null; yearsExperience: number | null;
  ratingAvg: number; ratingCount: number; completedJobs: number; offersReceived: number; offersAccepted: number;
  isOnline: boolean; lastLat: number | null; lastLng: number | null; orientationCompletedAt: string | null;
  quizScore: number | null; quizPassedAt: string | null; submittedAt: string | null; approvedAt: string | null;
  suspendedUntil: string | null; suspensionReason: string | null; warnings: number; createdAt: string;
}
export type DocumentType = "government_id" | "selfie" | "nbi_clearance" | "certificate";
export interface ProDocument { id: string; proId: string; type: DocumentType; storagePath: string; status: "pending" | "approved" | "rejected"; expiresAt: string | null; reviewerNote: string | null; createdAt: string }
export interface ProRate { proId: string; serviceId: string; priceCents: number }
export interface AvailabilitySlot { weekday: number; startTime: string; endTime: string }
export interface PayoutAccount { proId: string; type: "gcash" | "bank"; accountName: string; bankName: string | null; accountNumber: string; accountLast4: string }

export interface BookingAddress { label: string; line1: string; city: string; lat: number; lng: number; notes?: string | null }
export interface Booking {
  id: string; code: string; customerId: string; proId: string | null; requestedProId: string | null; serviceId: string;
  quantity: number; address: BookingAddress; lat: number; lng: number; description: string; photoPaths: string[];
  scheduledAt: string | null; status: BookingStatus; unitPriceCents: number; jobPriceCents: number; serviceFeeCents: number;
  discountCents: number; creditsAppliedCents: number; totalCents: number; platformFeeCents: number; proEarningsCents: number;
  promoId: string | null; paymentMethod: "gcash" | "card" | "paymaya" | "cash"; startCode: string; offersSent: number;
  cancelledReason: string | null; completedAt: string | null; createdAt: string; updatedAt: string;
}
export type NewBooking = Omit<Booking, "id" | "code" | "status" | "startCode" | "offersSent" | "cancelledReason" | "completedAt" | "createdAt" | "updatedAt">;
export interface BookingEvent { bookingId: string; fromStatus: BookingStatus | null; toStatus: BookingStatus; actorId: string | null; actorRole: string; note: string | null; createdAt: string }
export interface Offer { id: string; bookingId: string; proId: string; status: "pending" | "accepted" | "declined" | "expired" | "cancelled"; distanceKm: number | null; expiresAt: string; createdAt: string }
export interface ExtraWork { id: string; bookingId: string; description: string; amountCents: number; status: "pending" | "approved" | "declined"; createdAt: string }
export interface Reschedule { id: string; bookingId: string; requestedBy: string; proposedAt: string; previousAt: string | null; status: "pending" | "accepted" | "declined"; createdAt: string }
export interface Message { id: string; bookingId: string; senderId: string; body: string; createdAt: string }

export type PaymentPurpose = "booking" | "extra_work" | "tip" | "cancellation_fee";
export interface Payment {
  id: string; bookingId: string; provider: string; providerRef: string | null; providerPaymentId: string | null; method: string; purpose: PaymentPurpose;
  amountCents: number; refundedCents: number; status: "pending" | "paid" | "failed" | "refunded" | "partially_refunded" | "cash_due" | "cash_collected";
  checkoutUrl: string | null; failureReason: string | null; createdAt: string;
}
export interface Refund { id: string; paymentId: string; amountCents: number; reason: string; status: "pending" | "succeeded" | "failed"; providerRef: string | null; createdBy: string | null; createdAt: string }
export interface LedgerEntry { id: number; proId: string; bookingId: string | null; payoutId: string | null; kind: "job" | "extra_work" | "tip" | "adjustment" | "payout" | "payout_reversal"; amountCents: number; availableAt: string; note: string | null; createdAt: string }
export interface Payout { id: string; proId: string; amountCents: number; status: "requested" | "approved" | "sent" | "failed" | "on_hold"; method: string; accountSnapshot: Record<string, unknown>; providerRef: string | null; approvedBy: string | null; holdReason: string | null; createdAt: string }

export interface Promo {
  id: string; code: string; description: string; kind: "fixed" | "percent"; value: number; maxDiscountCents: number | null; minSpendCents: number | null;
  maxRedemptions: number | null; perUserLimit: number; newCustomersOnly: boolean; serviceId: string | null; startsAt: string; endsAt: string | null; isActive: boolean; createdAt: string;
}
export interface Credit { id: string; userId: string; amountCents: number; consumedCents: number; reason: string; expiresAt: string | null; createdAt: string }

export type DisputeType = "dispute" | "customer_report" | "pro_report" | "safety";
export interface Dispute {
  id: string; code: string; bookingId: string; type: DisputeType; openedBy: string; reason: string; details: string; status: "open" | "resolved";
  resolution: string | null; resolutionNote: string | null; refundCents: number | null; resolvedBy: string | null; resolvedAt: string | null; createdAt: string;
}
export interface Review {
  id: string; bookingId: string; authorId: string; subjectId: string; direction: "customer_to_pro" | "pro_to_customer"; rating: number;
  comment: string | null; tipCents: number; reply: string | null; status: "published" | "flagged" | "hidden"; flagReason: string | null; createdAt: string;
}
export interface Notification { id: string; userId: string; kind: string; title: string; body: string; data: Record<string, unknown>; readAt: string | null; createdAt: string }
export interface AdminMember { userId: string; role: AdminRole; createdAt: string }
export interface AuditEntry { id: number; actorId: string | null; action: string; entity: string; entityId: string | null; meta: Record<string, unknown>; createdAt: string }
export interface PageResult<T> { items: T[]; total: number }
export interface PageQuery { page: number; pageSize: number }
