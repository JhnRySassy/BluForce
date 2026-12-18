import type { BookingStatus, PlatformSettings } from "@bluforce/shared";
import type * as R from "../domain/records";

/**
 * Repository contracts. Services depend on these interfaces only (Dependency Inversion),
 * so storage can be swapped (Supabase in production, in-memory in tests).
 */
export interface IProfileRepository {
  findById(id: string): Promise<R.Profile | null>;
  update(
    id: string,
    patch: Partial<Omit<R.Profile, "id" | "createdAt">>,
  ): Promise<R.Profile>;
  list(
    q: R.PageQuery & { search?: string; role?: "customer" | "pro" },
  ): Promise<R.PageResult<R.Profile>>;
  findByIds(ids: string[]): Promise<R.Profile[]>;
  findAdminMember(userId: string): Promise<R.AdminMember | null>;
  listAdminMembers(): Promise<
    (R.AdminMember & { profile: R.Profile | null })[]
  >;
  upsertAdminMember(
    userId: string,
    role: R.AdminMember["role"],
    invitedBy: string,
  ): Promise<void>;
  removeAdminMember(userId: string): Promise<void>;
  revokeSessions(userId: string): Promise<void>;
  listDueDeletions(before: Date): Promise<R.Profile[]>;
  findByReferralCode(code: string): Promise<R.Profile | null>;
  revokeSession(userId: string, sessionId: string): Promise<void>;
}

export interface IAddressRepository {
  listByUser(userId: string): Promise<R.Address[]>;
  findById(id: string): Promise<R.Address | null>;
  create(a: Omit<R.Address, "id">): Promise<R.Address>;
  update(
    id: string,
    patch: Partial<Omit<R.Address, "id" | "userId">>,
  ): Promise<R.Address>;
  delete(id: string): Promise<void>;
  clearDefault(userId: string): Promise<void>;
}

export interface ICatalogRepository {
  listCategories(): Promise<R.Category[]>;
  listServices(opts?: {
    includeInactive?: boolean;
    categoryId?: string;
  }): Promise<R.Service[]>;
  findService(id: string): Promise<R.Service | null>;
  createService(
    s: Omit<R.Service, "id" | "slug"> & { slug: string },
  ): Promise<R.Service>;
  updateService(
    id: string,
    patch: Partial<Omit<R.Service, "id">>,
  ): Promise<R.Service>;
  listAreas(opts?: { includeInactive?: boolean }): Promise<R.ServiceArea[]>;
  updateArea(
    id: string,
    patch: Partial<Pick<R.ServiceArea, "isActive" | "radiusKm">>,
  ): Promise<R.ServiceArea>;
  serviceStats(
    serviceId: string,
  ): Promise<{ ratingAvg: number; ratingCount: number; bookings: number }>;
  latestServiceReview(
    serviceId: string,
  ): Promise<
    (R.Review & { authorName: string | null; city: string | null }) | null
  >;
  addToWaitlist(
    email: string,
    lat: number | null,
    lng: number | null,
  ): Promise<void>;
}

export interface ISettingsRepository {
  getAll(): Promise<Partial<PlatformSettings>>;
  set(values: Partial<PlatformSettings>, updatedBy: string): Promise<void>;
}

export interface CandidatePro {
  proId: string;
  distanceKm: number;
  ratingAvg: number;
  priceCents: number;
}

export interface IProRepository {
  findProfile(userId: string): Promise<R.ProProfile | null>;
  createProfile(userId: string): Promise<R.ProProfile>;
  updateProfile(
    userId: string,
    patch: Partial<Omit<R.ProProfile, "userId" | "createdAt">>,
  ): Promise<R.ProProfile>;
  incrementStats(
    userId: string,
    stats: {
      offersReceived?: number;
      offersAccepted?: number;
      completedJobs?: number;
      warnings?: number;
    },
  ): Promise<void>;
  list(
    q: R.PageQuery & { status?: string; search?: string },
  ): Promise<R.PageResult<R.ProProfile & { profile: R.Profile | null }>>;
  listDocuments(proId: string): Promise<R.ProDocument[]>;
  addDocument(
    d: Omit<R.ProDocument, "id" | "createdAt" | "status" | "reviewerNote">,
  ): Promise<R.ProDocument>;
  reviewDocuments(
    proId: string,
    types: R.DocumentType[] | "all",
    status: "approved" | "rejected",
    note: string | null,
    reviewer: string,
  ): Promise<void>;
  listRates(proId: string): Promise<R.ProRate[]>;
  setRates(proId: string, rates: Omit<R.ProRate, "proId">[]): Promise<void>;
  findRate(proId: string, serviceId: string): Promise<R.ProRate | null>;
  listAreaIds(proId: string): Promise<string[]>;
  setAreas(proId: string, areaIds: string[]): Promise<void>;
  listAvailability(proId: string): Promise<R.AvailabilitySlot[]>;
  setAvailability(proId: string, slots: R.AvailabilitySlot[]): Promise<void>;
  findPayoutAccount(proId: string): Promise<R.PayoutAccount | null>;
  upsertPayoutAccount(a: R.PayoutAccount): Promise<void>;
  findCandidates(q: {
    serviceId: string;
    lat: number;
    lng: number;
    radiusKm: number;
    exclude: string[];
    limit: number;
  }): Promise<CandidatePro[]>;
  listProsForService(
    serviceId: string,
    q: { lat?: number; lng?: number; limit: number },
  ): Promise<
    (R.ProProfile & {
      profile: R.Profile | null;
      priceCents: number;
      distanceKm: number | null;
    })[]
  >;
  listExpiringDocuments(withinDays: number): Promise<R.ProDocument[]>;
  onTimeRate(proId: string): Promise<number | null>;
  /** B1 · Top pros near you: approved pros ranked by rating, nearest first when a point is given. */
  listTop(q: {
    lat?: number;
    lng?: number;
    limit: number;
  }): Promise<
    (R.ProProfile & { profile: R.Profile | null; distanceKm: number | null })[]
  >;
  countOnlineNear(lat: number, lng: number, radiusKm: number): Promise<number>;
}

export interface BookingListQuery extends R.PageQuery {
  customerId?: string;
  proId?: string;
  statuses?: BookingStatus[];
  search?: string;
}

export interface IBookingRepository {
  create(b: R.NewBooking): Promise<R.Booking>;
  findById(id: string): Promise<R.Booking | null>;
  list(q: BookingListQuery): Promise<R.PageResult<R.Booking>>;
  /** Atomic compare-and-set status change that also writes the event. Returns null if the status changed meanwhile. */
  transition(
    id: string,
    from: BookingStatus,
    to: BookingStatus,
    actor: { id: string | null; role: string },
    note: string | null,
    patch?: {
      proId?: string;
      clearPro?: boolean;
      scheduledAt?: string;
      cancelledReason?: string;
      cancelledBy?: string;
    },
  ): Promise<R.Booking | null>;
  update(
    id: string,
    patch: Partial<
      Pick<
        R.Booking,
        | "jobPriceCents"
        | "totalCents"
        | "platformFeeCents"
        | "proEarningsCents"
        | "offersSent"
        | "photoPaths"
        | "beforePhotoPaths"
        | "afterPhotoPaths"
        | "checklist"
        | "startAttempts"
        | "startLockedUntil"
      >
    >,
  ): Promise<R.Booking>;
  findByIdempotencyKey(customerId: string, key: string): Promise<R.Booking | null>;
  /** Bookings still in `status` that last changed at or before `before` (expiry jobs). */
  listByStatusUpdatedBefore(status: BookingStatus, before: Date): Promise<R.Booking[]>;
  listEvents(bookingId: string): Promise<R.BookingEvent[]>;
  addExtraWork(
    e: Omit<R.ExtraWork, "id" | "createdAt" | "status">,
  ): Promise<R.ExtraWork>;
  countForCustomer(customerId: string): Promise<number>;
  listExtraWork(bookingId: string): Promise<R.ExtraWork[]>;
  decideExtraWork(
    id: string,
    status: "approved" | "declined",
  ): Promise<R.ExtraWork>;
  addReschedule(
    r: Omit<R.Reschedule, "id" | "createdAt" | "status">,
  ): Promise<R.Reschedule>;
  findPendingReschedule(bookingId: string): Promise<R.Reschedule | null>;
  decideReschedule(id: string, status: "accepted" | "declined"): Promise<void>;
  listAwaitingConfirmationBefore(before: Date): Promise<R.Booking[]>;
  countByStatusSince(since: Date): Promise<Record<string, number>>;
  sumGmvSince(since: Date): Promise<number>;
  /** Slim booking rows created since a time, for the Overview trend charts. */
  listTrendRowsSince(
    since: Date,
  ): Promise<
    {
      createdAt: string;
      status: string;
      totalCents: number;
      serviceFeeCents: number;
      platformFeeCents: number;
    }[]
  >;
  sumFeesSince(
    since: Date,
  ): Promise<{ serviceFeeCents: number; platformFeeCents: number }>;
}

export interface IOfferRepository {
  create(o: Omit<R.Offer, "id" | "createdAt" | "status">): Promise<R.Offer>;
  findById(id: string): Promise<R.Offer | null>;
  listByBooking(bookingId: string): Promise<R.Offer[]>;
  listPendingForPro(proId: string): Promise<R.Offer[]>;
  listExpired(now: Date): Promise<R.Offer[]>;
  setStatus(
    id: string,
    from: R.Offer["status"],
    to: R.Offer["status"],
  ): Promise<boolean>;
  cancelPendingForBooking(bookingId: string): Promise<void>;
  setDeclineReason(id: string, reason: string): Promise<void>;
}

export interface IMessageRepository {
  list(bookingId: string, limit: number): Promise<R.Message[]>;
  create(m: Omit<R.Message, "id" | "createdAt">): Promise<R.Message>;
  /** I2 · Inbox: the newest message of each booking. */
  latestByBookings(bookingIds: string[]): Promise<R.Message[]>;
}

export interface IPaymentRepository {
  create(
    p: Omit<
      R.Payment,
      | "id"
      | "createdAt"
      | "refundedCents"
      | "failureReason"
      | "providerPaymentId"
    >,
  ): Promise<R.Payment>;
  findById(id: string): Promise<R.Payment | null>;
  findByProviderRef(provider: string, ref: string): Promise<R.Payment | null>;
  listByBooking(bookingId: string): Promise<R.Payment[]>;
  update(
    id: string,
    patch: Partial<
      Pick<
        R.Payment,
        | "status"
        | "providerRef"
        | "providerPaymentId"
        | "checkoutUrl"
        | "refundedCents"
        | "failureReason"
      >
    >,
  ): Promise<R.Payment>;
  list(
    q: R.PageQuery & { status?: string },
  ): Promise<
    R.PageResult<
      R.Payment & { bookingCode: string; customerName: string | null }
    >
  >;
  createRefund(r: Omit<R.Refund, "id" | "createdAt">): Promise<R.Refund>;
  updateRefund(
    id: string,
    patch: Partial<Pick<R.Refund, "status" | "providerRef">>,
  ): Promise<void>;
  listRefunds(
    q: R.PageQuery,
  ): Promise<
    R.PageResult<R.Refund & { bookingId: string; bookingCode: string }>
  >;
  /** I4 · Recent transactions for a customer. */
  listForCustomer(
    customerId: string,
    limit: number,
  ): Promise<(R.Payment & { serviceName: string; bookingCode: string })[]>;
}

export interface ILedgerRepository {
  add(e: Omit<R.LedgerEntry, "id" | "createdAt">): Promise<R.LedgerEntry>;
  balance(
    proId: string,
  ): Promise<{ availableCents: number; pendingCents: number }>;
  list(proId: string, q: R.PageQuery): Promise<R.PageResult<R.LedgerEntry>>;
  sumSince(
    proId: string,
    since: Date,
    kinds: R.LedgerEntry["kind"][],
  ): Promise<number>;
  hasEntryForBooking(
    bookingId: string,
    kind: R.LedgerEntry["kind"],
  ): Promise<boolean>;
  createPayout(
    p: Omit<R.Payout, "id" | "createdAt" | "providerRef" | "approvedBy">,
  ): Promise<R.Payout>;
  /** Atomic cash-out: balance check, payout and ledger row in one transaction. Null when the balance is too low. */
  requestPayout(p: {
    proId: string;
    amountCents: number;
    status: "requested" | "on_hold";
    method: string;
    accountSnapshot: Record<string, unknown>;
    holdReason: string | null;
  }): Promise<R.Payout | null>;
  /** Atomically takes a pending payout for this admin. Null if it was already taken or handled. */
  claimPayout(id: string, adminId: string): Promise<R.Payout | null>;
  findPayout(id: string): Promise<R.Payout | null>;
  updatePayout(
    id: string,
    patch: Partial<
      Pick<R.Payout, "status" | "providerRef" | "approvedBy" | "holdReason">
    >,
  ): Promise<R.Payout>;
  listPayouts(
    q: R.PageQuery & { proId?: string; status?: string },
  ): Promise<R.PageResult<R.Payout & { proName: string | null }>>;
  listSince(proId: string, since: Date): Promise<R.LedgerEntry[]>;
  listForBooking(proId: string, bookingId: string): Promise<R.LedgerEntry[]>;
}

/** Cash due owed by pros (pro_due_ledger) and their payments of it (due_payments). */
export interface IDueRepository {
  add(e: Omit<R.DueEntry, "id" | "createdAt">): Promise<R.DueEntry>;
  /** All entries of one pro, oldest first. */
  list(proId: string): Promise<R.DueEntry[]>;
  /** Admin: what pros still owe BLUFORCE (all time) and what was paid back since `since`. */
  totals(since: Date): Promise<{ owedCents: number; collectedCents: number }>;
  /** Admin: every pro who currently owes BLUFORCE, biggest due first. */
  listOwing(): Promise<
    {
      proId: string;
      proName: string | null;
      phone: string | null;
      owedCents: number;
      cashJobs: number;
      oldestAt: string | null;
    }[]
  >;
  hasCashJobEntry(bookingId: string): Promise<boolean>;
  createPayment(p: Omit<R.DuePayment, "id" | "createdAt">): Promise<R.DuePayment>;
  updatePayment(
    id: string,
    patch: Partial<Pick<R.DuePayment, "status" | "providerRef" | "providerPaymentId" | "checkoutUrl">>,
  ): Promise<R.DuePayment>;
  findPaymentByProviderRef(provider: string, providerRef: string): Promise<R.DuePayment | null>;
  findPendingPayment(proId: string): Promise<R.DuePayment | null>;
}

export interface IPromoRepository {
  findByCode(code: string): Promise<R.Promo | null>;
  findById(id: string): Promise<R.Promo | null>;
  list(
    q: R.PageQuery,
  ): Promise<R.PageResult<R.Promo & { redemptions: number }>>;
  create(
    p: Omit<R.Promo, "id" | "createdAt" | "isActive">,
    createdBy: string,
  ): Promise<R.Promo>;
  setActive(id: string, isActive: boolean): Promise<void>;
  countRedemptions(promoId: string, userId?: string): Promise<number>;
  redeem(r: {
    promoId: string;
    userId: string;
    bookingId: string;
    discountCents: number;
  }): Promise<boolean>;
  releaseRedemption(bookingId: string): Promise<void>;
  listActiveCredits(userId: string, now: Date): Promise<R.Credit[]>;
  addCredit(c: {
    userId: string;
    amountCents: number;
    reason: string;
    createdBy: string | null;
    expiresAt: string | null;
  }): Promise<R.Credit>;
  consumeCredit(id: string, userId: string, cents: number): Promise<boolean>;
  /** I20 · Promos a customer can use now. */
  listAvailable(now: Date): Promise<R.Promo[]>;
}

export interface IDisputeRepository {
  create(
    d: Omit<
      R.Dispute,
      | "id"
      | "code"
      | "createdAt"
      | "status"
      | "resolution"
      | "resolutionNote"
      | "refundCents"
      | "resolvedBy"
      | "resolvedAt"
    >,
  ): Promise<R.Dispute>;
  findById(id: string): Promise<R.Dispute | null>;
  list(
    q: R.PageQuery & { status?: string; type?: string },
  ): Promise<R.PageResult<R.Dispute>>;
  resolve(
    id: string,
    r: {
      resolution: string;
      note: string;
      refundCents: number | null;
      resolvedBy: string;
    },
  ): Promise<R.Dispute>;
  hasOpenForBooking(bookingId: string): Promise<boolean>;
  hasOpenForPro(proId: string): Promise<boolean>;
}

export interface IReviewRepository {
  create(r: Omit<R.Review, "id" | "createdAt" | "reply">): Promise<R.Review>;
  findByBooking(
    bookingId: string,
    direction: R.Review["direction"],
  ): Promise<R.Review | null>;
  findById(id: string): Promise<R.Review | null>;
  listForSubject(
    subjectId: string,
    q: R.PageQuery & { publishedOnly?: boolean },
  ): Promise<
    R.PageResult<
      R.Review & { authorName: string | null; serviceName?: string | null }
    >
  >;
  list(
    q: R.PageQuery & { status?: string; direction?: string },
  ): Promise<
    R.PageResult<
      R.Review & {
        authorName: string | null;
        subjectName: string | null;
        bookingCode: string;
      }
    >
  >;
  update(
    id: string,
    patch: Partial<Pick<R.Review, "status" | "reply">>,
  ): Promise<void>;
  aggregate(subjectId: string): Promise<{ avg: number; count: number }>;
  /** Star counts 1–5 for the reviews summary (I21 / P7f). */
  distribution(subjectId: string): Promise<Record<1 | 2 | 3 | 4 | 5, number>>;
}

export interface INotificationRepository {
  create(
    n: Omit<R.Notification, "id" | "createdAt" | "readAt">,
  ): Promise<R.Notification>;
  list(userId: string, q: R.PageQuery): Promise<R.PageResult<R.Notification>>;
  markRead(userId: string, ids: string[] | "all"): Promise<void>;
  addPushToken(userId: string, token: string, platform: string): Promise<void>;
  listPushTokens(userId: string): Promise<string[]>;
  removePushTokens(tokens: string[]): Promise<void>;
  removeAllPushTokens(userId: string): Promise<void>;
}

export interface IAuditRepository {
  record(e: Omit<R.AuditEntry, "id" | "createdAt">): Promise<void>;
  list(
    q: R.PageQuery,
  ): Promise<R.PageResult<R.AuditEntry & { actorName: string | null }>>;
}

// ---------- account extras ----------
export interface IFavoriteRepository {
  listProIds(customerId: string): Promise<string[]>;
  add(customerId: string, proId: string): Promise<void>;
  remove(customerId: string, proId: string): Promise<void>;
}
export interface IEmergencyContactRepository {
  list(userId: string): Promise<R.EmergencyContact[]>;
  create(
    c: Omit<R.EmergencyContact, "id" | "createdAt">,
  ): Promise<R.EmergencyContact>;
  delete(userId: string, id: string): Promise<void>;
}
export interface IDeviceRepository {
  /** Insert or refresh the device for this sign-in session. */
  touch(
    d: Omit<R.Device, "id" | "createdAt" | "lastActiveAt">,
  ): Promise<R.Device>;
  list(userId: string): Promise<R.Device[]>;
  findById(id: string): Promise<R.Device | null>;
  delete(id: string): Promise<void>;
  deleteAllExcept(userId: string, keepId: string | null): Promise<void>;
}
export interface IPaymentMethodRepository {
  list(userId: string): Promise<R.SavedPaymentMethod[]>;
  findById(id: string): Promise<R.SavedPaymentMethod | null>;
  create(
    m: Omit<R.SavedPaymentMethod, "id" | "createdAt">,
  ): Promise<R.SavedPaymentMethod>;
  delete(id: string): Promise<void>;
  clearDefault(userId: string): Promise<void>;
  setDefault(id: string): Promise<void>;
}
export interface IReferralRepository {
  findByReferee(refereeId: string): Promise<R.Referral | null>;
  listByReferrer(
    referrerId: string,
  ): Promise<(R.Referral & { refereeName: string | null })[]>;
  create(
    r: Omit<R.Referral, "id" | "createdAt" | "rewardedAt">,
  ): Promise<R.Referral>;
  markRewarded(id: string): Promise<void>;
}
/** When each user last opened each chat thread ("booking:<id>" / "support"). */
export interface IChatReadRepository {
  list(userId: string): Promise<Record<string, string>>;
  mark(userId: string, thread: string): Promise<void>;
}
export interface ISupportRepository {
  list(userId: string, limit: number): Promise<R.SupportMessage[]>;
  /** Newest message of each user's support thread, newest thread first (admin inbox). */
  latestPerUser(limit: number): Promise<R.SupportMessage[]>;
  create(
    m: Omit<R.SupportMessage, "id" | "createdAt">,
  ): Promise<R.SupportMessage>;
}
