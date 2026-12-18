import { z } from "zod";
import { BOOKING_STATUSES } from "./booking";

/** Request contracts validated by the API (Zod) and reused by the clients for forms. */
const uuid = z.uuid();
const cents = z.number().int().nonnegative();
const phPhone = z.string().regex(/^\+639\d{9}$/, "Use the format +639XXXXXXXXX");

export const Pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ---------- profile ----------
export const UpdateProfileInput = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  phone: phPhone.optional(),
  avatarUrl: z.url().optional(),
  email: z.email().optional(),
  activeMode: z.enum(["customer", "pro"]).optional(),
});
export const PreferencesInput = z.object({
  language: z.enum(["en", "fil", "ceb"]),
  shareLiveLocation: z.boolean(), personalizedOffers: z.boolean(), marketing: z.boolean(), readReceipts: z.boolean(),
  notifyJobRequests: z.boolean(), notifyMessages: z.boolean(), notifyPayouts: z.boolean(), notifyReminders: z.boolean(), notifyNews: z.boolean(),
}).partial();
export const ApplyReferralInput = z.object({ code: z.string().trim().toUpperCase().min(3).max(30) });
export const WaitlistInput = z.object({ email: z.email(), lat: z.number().optional(), lng: z.number().optional() });
export const EmergencyContactInput = z.object({ name: z.string().trim().min(2).max(80), relation: z.string().trim().max(40).default(""), phone: z.string().trim().regex(/^\+?\d[\d\s-]{6,18}$/, "Enter a valid phone number") });
export const DeviceInput = z.object({ name: z.string().trim().min(1).max(80), platform: z.enum(["ios", "android", "web"]), location: z.string().max(80).optional() });
export const PaymentMethodInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("gcash"), mobileNumber: phPhone, makeDefault: z.boolean().default(false) }),
  z.object({ type: z.literal("paymaya"), mobileNumber: phPhone, makeDefault: z.boolean().default(false) }),
  /** Cards are tokenized by the gateway on the device; only the token and display details reach the API. */
  z.object({ type: z.literal("card"), providerRef: z.string().min(4).max(120), brand: z.string().max(20), last4: z.string().regex(/^\d{4}$/), expMonth: z.number().int().min(1).max(12), expYear: z.number().int().min(2024).max(2100), makeDefault: z.boolean().default(false) }),
]);
export type PaymentMethodInput = z.infer<typeof PaymentMethodInput>;
export const EnableRoleInput = z.object({ role: z.enum(["customer", "pro"]) });
export const PushTokenInput = z.object({ token: z.string().min(10), platform: z.enum(["ios", "android", "web"]) });

export const AddressInput = z.object({
  label: z.string().trim().min(1).max(40),
  line1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(80),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  notes: z.string().max(300).optional(),
  isDefault: z.boolean().optional(),
});

// ---------- bookings ----------
export const PaymentMethod = z.enum(["gcash", "card", "paymaya", "cash"]);
export type PaymentMethod = z.infer<typeof PaymentMethod>;

export const QuoteInput = z.object({
  serviceId: uuid,
  proId: uuid.optional(),
  quantity: z.number().int().min(1).max(20).default(1),
  promoCode: z.string().trim().toUpperCase().max(40).optional(),
  useCredits: z.boolean().default(true),
});

export const CreateBookingInput = QuoteInput.extend({
  addressId: uuid,
  description: z.string().trim().min(5).max(1000),
  photoPaths: z.array(z.string()).max(6).default([]),
  variant: z.string().trim().max(40).optional(),
  /** ISO time; omit for "as soon as possible". */
  scheduledAt: z.iso.datetime().optional(),
  paymentMethod: PaymentMethod,
  /** Client-generated; a retry with the same key returns the booking already created. */
  idempotencyKey: z.string().trim().min(8).max(64).optional(),
});

export const CancelBookingInput = z.object({ reason: z.string().trim().min(3).max(300) });
export const RescheduleInput = z.object({ proposedAt: z.iso.datetime() });
export const RescheduleDecisionInput = z.object({ accept: z.boolean() });
export const ExtraWorkInput = z.object({ description: z.string().trim().min(3).max(300), amountCents: cents.min(100).max(5_000_000), note: z.string().trim().max(500).optional(), photoPath: z.string().optional() });
export const BeforePhotosInput = z.object({ photoPaths: z.array(z.string()).min(1).max(6) });
export const DeclineOfferInput = z.object({ reason: z.string().trim().min(2).max(120).optional() });
export const ExtraWorkDecisionInput = z.object({ approve: z.boolean() });
export const ArriveInput = z.object({ startCode: z.string().regex(/^\d{4}$/) });
export const CompleteJobInput = z.object({ afterPhotoPaths: z.array(z.string()).min(1).max(6), checklist: z.array(z.string()).default([]) });
export const MessageInput = z.object({ body: z.string().trim().min(1).max(2000) });
export const ReviewInput = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional(), tipCents: cents.max(500_000).default(0), tags: z.array(z.string().max(30)).max(10).default([]), favorite: z.boolean().default(false) });
export const ReportInput = z.object({
  type: z.enum(["dispute", "customer_report", "pro_report", "safety"]),
  reason: z.string().trim().min(3).max(120),
  details: z.string().trim().min(5).max(2000),
  photoPaths: z.array(z.string()).max(6).default([]),
});
export const BookingListQuery = Pagination.extend({ status: z.enum(BOOKING_STATUSES as [string, ...string[]]).optional(), scope: z.enum(["active", "past", "all"]).default("all") });

// ---------- pro ----------
export const DocumentType = z.enum(["government_id", "selfie", "nbi_clearance", "certificate", "work_photo"]);
export const UploadUrlInput = z.object({ type: DocumentType, fileName: z.string().min(1).max(120), contentType: z.string().regex(/^(image\/(jpeg|png|webp)|application\/pdf)$/) });
export const SubmitDocumentInput = z.object({ type: DocumentType, storagePath: z.string().min(3), expiresAt: z.iso.date().optional() });
export const QuizSubmitInput = z.object({ answers: z.array(z.number().int().min(0).max(5)).length(20) });
export const ProStatusInput = z.object({ online: z.boolean(), lat: z.number().optional(), lng: z.number().optional() });
export const ProRatesInput = z.object({ rates: z.array(z.object({ serviceId: uuid, priceCents: cents.min(100) })).max(50) });
export const ProAreasInput = z.object({ areaIds: z.array(uuid).min(1).max(30) });
export const AvailabilityInput = z.object({
  slots: z.array(z.object({ weekday: z.number().int().min(0).max(6), start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/) })).max(28),
  breakStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(), breakEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  vacationMode: z.boolean().optional(),
});
export const HomeBaseInput = z.object({ label: z.string().trim().max(120).optional(), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), radiusKm: z.number().int().min(1).max(50) });
export const ProProfileInput = z.object({ fullName: z.string().trim().min(2).max(80).optional(), bio: z.string().max(600).optional(), yearsExperience: z.number().int().min(0).max(60).optional(), avatarUrl: z.url().optional() });
export const PayoutAccountInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("gcash"), accountName: z.string().min(2).max(80), mobileNumber: phPhone }),
  z.object({ type: z.literal("bank"), accountName: z.string().min(2).max(80), bankName: z.string().min(2).max(80), accountNumber: z.string().regex(/^\d{6,20}$/) }),
]);
export const CashOutInput = z.object({ amountCents: cents.min(1) });
export const RateCustomerInput = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(500).optional(), tags: z.array(z.string().max(30)).max(10).default([]) });

// ---------- admin ----------
export const AdminDecisionNote = z.object({ note: z.string().trim().max(1000).optional() });
export const RequestResubmissionInput = z.object({ note: z.string().trim().min(5).max(1000), documentTypes: z.array(DocumentType).min(1) });
export const AdminCancelInput = z.object({ reason: z.string().trim().min(3).max(300), refund: z.boolean().default(true) });
export const AdminRefundInput = z.object({ amountCents: cents.min(1), reason: z.string().trim().min(3).max(300) });
export const SuspendInput = z.object({ reason: z.string().trim().min(3).max(300), days: z.number().int().min(1).max(365).optional() });
export const CreditInput = z.object({ amountCents: cents.min(100).max(1_000_000), reason: z.string().trim().min(3).max(200) });
export const ResolveDisputeInput = z.object({
  resolution: z.enum(["release_to_pro", "full_refund", "partial_refund", "free_revisit", "warn_pro", "suspend_pro", "no_show_fee", "waive", "no_action"]),
  refundCents: cents.optional(),
  note: z.string().trim().min(3).max(1000),
});
export const ServiceInput = z.object({
  categoryId: uuid,
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).default(""),
  inclusions: z.array(z.string().max(120)).max(20).default([]),
  checklist: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  basePriceCents: cents.nullable(),
  priceUnit: z.enum(["job", "unit", "hour"]).default("job"),
  estDuration: z.string().max(40).default(""),
  isActive: z.boolean().default(true),
  variants: z.array(z.string().max(40)).max(10).optional(),
  displayGroup: z.enum(["aircon", "electrical", "plumbing", "appliance", "auto", "cleaning", "carpentry"]).optional(),
});
export const ToggleInput = z.object({ isActive: z.boolean() });
export const SettingsInput = z.object({
  platformFeeBps: z.number().int().min(0).max(5000).optional(),
  serviceFeeCents: cents.optional(),
  acceptWindowSeconds: z.number().int().min(15).max(600).optional(),
  matchingRadiusKm: z.number().min(1).max(100).optional(),
  maxOffersPerBooking: z.number().int().min(1).max(20).optional(),
  lateCancelFeeCents: cents.optional(),
  lateCancelWindowMinutes: z.number().int().min(0).max(1440).optional(),
  noShowWaitMinutes: z.number().int().min(5).max(180).optional(),
  autoConfirmHours: z.number().int().min(1).max(168).optional(),
  minCashOutCents: cents.optional(),
  dueLimitCents: cents.optional(),
  dueMaxDays: z.number().int().min(1).max(60).optional(),
});
export const PromoInput = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/),
  description: z.string().trim().max(120),
  kind: z.enum(["fixed", "percent"]),
  value: z.number().int().positive(),
  maxDiscountCents: cents.optional(),
  minSpendCents: cents.optional(),
  maxRedemptions: z.number().int().positive().optional(),
  perUserLimit: z.number().int().positive().default(1),
  newCustomersOnly: z.boolean().default(false),
  serviceId: uuid.optional(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime().optional(),
});
export const ModerateReviewInput = z.object({ action: z.enum(["keep", "hide"]) });
export const InviteMemberInput = z.object({ email: z.email(), role: z.enum(["admin", "ops", "verifier", "support", "finance"]) });
export const UpdateMemberInput = z.object({ role: z.enum(["admin", "ops", "verifier", "support", "finance"]) });

export type CreateBookingInput = z.infer<typeof CreateBookingInput>;
export type QuoteInput = z.infer<typeof QuoteInput>;
export type ResolveDisputeInput = z.infer<typeof ResolveDisputeInput>;
export type PayoutAccountInput = z.infer<typeof PayoutAccountInput>;
export type PromoInput = z.infer<typeof PromoInput>;
export type ServiceInput = z.infer<typeof ServiceInput>;
