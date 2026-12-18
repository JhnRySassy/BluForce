import { randomUUID } from "node:crypto";
import type * as I from "../src/repositories/interfaces";
import type * as R from "../src/domain/records";

/** In-memory repositories for unit tests. Only the methods the tested flows use are implemented. */
const now = () => new Date().toISOString();
const notUsed = () => {
  throw new Error("not used in this test");
};

export class Memory {
  profiles = new Map<string, R.Profile>();
  addresses = new Map<string, R.Address>();
  services = new Map<string, R.Service>();
  areas: R.ServiceArea[] = [];
  pros = new Map<string, R.ProProfile>();
  rates: R.ProRate[] = [];
  bookings = new Map<string, R.Booking>();
  events: R.BookingEvent[] = [];
  offers = new Map<string, R.Offer>();
  extra: R.ExtraWork[] = [];
  reschedules: R.Reschedule[] = [];
  payments = new Map<string, R.Payment>();
  refunds: R.Refund[] = [];
  ledger: R.LedgerEntry[] = [];
  payouts = new Map<string, R.Payout>();
  due: R.DueEntry[] = [];
  duePayments: R.DuePayment[] = [];
  notifications: R.Notification[] = [];
  credits: R.Credit[] = [];
  seq = 20000;

  profileRepo(): I.IProfileRepository {
    return {
      findById: async (id) => this.profiles.get(id) ?? null,
      findByIds: async (ids) =>
        ids.map((i) => this.profiles.get(i)).filter(Boolean) as R.Profile[],
      update: async (id, patch) => {
        const p = { ...this.profiles.get(id)!, ...patch };
        this.profiles.set(id, p);
        return p;
      },
      findAdminMember: async () => null,
      list: notUsed,
      listAdminMembers: notUsed,
      upsertAdminMember: notUsed,
      removeAdminMember: notUsed,
      revokeSessions: async () => {},
      listDueDeletions: async () => [],
      findByReferralCode: async () => null,
      revokeSession: async () => {},
    };
  }
  addressRepo(): I.IAddressRepository {
    return {
      findById: async (id) => this.addresses.get(id) ?? null,
      listByUser: async (u) =>
        [...this.addresses.values()].filter((a) => a.userId === u),
      create: notUsed,
      update: notUsed,
      delete: notUsed,
      clearDefault: notUsed,
    };
  }
  catalogRepo(): I.ICatalogRepository {
    return {
      findService: async (id) => this.services.get(id) ?? null,
      listServices: async () => [...this.services.values()],
      listCategories: async () => [],
      listAreas: async () => this.areas,
      createService: notUsed,
      updateService: notUsed,
      updateArea: notUsed,
      serviceStats: async () => ({ ratingAvg: 0, ratingCount: 0, bookings: 0 }),
      latestServiceReview: async () => null,
      addToWaitlist: async () => {},
    };
  }
  settingsRepo(): I.ISettingsRepository {
    return { getAll: async () => ({}), set: async () => {} };
  }
  proRepo(): I.IProRepository {
    return {
      findProfile: async (id) => this.pros.get(id) ?? null,
      updateProfile: async (id, patch) => {
        const p = { ...this.pros.get(id)!, ...patch };
        this.pros.set(id, p);
        return p;
      },
      incrementStats: async (id, s) => {
        const p = this.pros.get(id)!;
        this.pros.set(id, {
          ...p,
          offersReceived: p.offersReceived + (s.offersReceived ?? 0),
          offersAccepted: p.offersAccepted + (s.offersAccepted ?? 0),
          completedJobs: p.completedJobs + (s.completedJobs ?? 0),
        });
      },
      findRate: async (proId, serviceId) =>
        this.rates.find(
          (r) => r.proId === proId && r.serviceId === serviceId,
        ) ?? null,
      listRates: async (proId) => this.rates.filter((r) => r.proId === proId),
      findCandidates: async (q) =>
        [...this.pros.values()]
          .filter(
            (p) =>
              p.isOnline &&
              p.verificationStatus === "approved" &&
              !q.exclude.includes(p.userId) &&
              this.rates.some(
                (r) => r.proId === p.userId && r.serviceId === q.serviceId,
              ),
          )
          .slice(0, q.limit)
          .map((p) => ({
            proId: p.userId,
            distanceKm: 1.2,
            ratingAvg: p.ratingAvg,
            priceCents: 0,
          })),
      createProfile: notUsed,
      list: notUsed,
      listDocuments: async () => [],
      addDocument: notUsed,
      reviewDocuments: notUsed,
      setRates: notUsed,
      listAreaIds: async () => [],
      setAreas: notUsed,
      listAvailability: async () => [],
      setAvailability: notUsed,
      findPayoutAccount: async () => null,
      upsertPayoutAccount: notUsed,
      listProsForService: notUsed,
      listExpiringDocuments: async () => [],
      onTimeRate: async () => null,
      listTop: async () => [],
      countOnlineNear: async () => 0,
    };
  }
  bookingRepo(): I.IBookingRepository {
    return {
      create: async (b) => {
        const id = randomUUID();
        const row: R.Booking = {
          ...b,
          id,
          code: `BF-${this.seq++}`,
          status: "REQUESTED",
          startCode: "4821",
          offersSent: 0,
          cancelledReason: null,
          completedAt: null,
          createdAt: now(),
          updatedAt: now(),
        };
        this.bookings.set(id, row);
        return row;
      },
      findById: async (id) => this.bookings.get(id) ?? null,
      list: async (q) => {
        const items = [...this.bookings.values()].filter(
          (b) =>
            (!q.customerId || b.customerId === q.customerId) &&
            (!q.proId || b.proId === q.proId) &&
            (!q.statuses || q.statuses.includes(b.status)),
        );
        return { items, total: items.length };
      },
      transition: async (id, from, to, actor, note, patch = {}) => {
        const b = this.bookings.get(id);
        if (!b || b.status !== from) return null;
        const next: R.Booking = {
          ...b,
          status: to,
          proId: patch.proId ?? (patch.clearPro ? null : b.proId),
          scheduledAt: patch.scheduledAt ?? b.scheduledAt,
          completedAt: to === "COMPLETED" ? now() : b.completedAt,
          updatedAt: now(),
        };
        this.bookings.set(id, next);
        this.events.push({
          bookingId: id,
          fromStatus: from,
          toStatus: to,
          actorId: actor.id,
          actorRole: actor.role,
          note,
          createdAt: now(),
        });
        return next;
      },
      update: async (id, patch) => {
        const b = { ...this.bookings.get(id)!, ...patch };
        this.bookings.set(id, b);
        return b;
      },
      listEvents: async (id) => this.events.filter((e) => e.bookingId === id),
      addExtraWork: async (e) => {
        const row: R.ExtraWork = {
          ...e,
          id: randomUUID(),
          status: "pending",
          createdAt: now(),
        };
        this.extra.push(row);
        return row;
      },
      listExtraWork: async (id) => this.extra.filter((e) => e.bookingId === id),
      decideExtraWork: async (id, status) => {
        const e = this.extra.find((x) => x.id === id)!;
        e.status = status;
        return e;
      },
      addReschedule: async (r) => {
        const row: R.Reschedule = { ...r, id: randomUUID(), status: "pending", createdAt: now() };
        this.reschedules.push(row);
        return row;
      },
      findPendingReschedule: async (id) =>
        this.reschedules.filter((r) => r.bookingId === id && r.status === "pending").at(-1) ?? null,
      decideReschedule: async (id, status) => {
        const r = this.reschedules.find((x) => x.id === id);
        if (r) r.status = status;
      },
      listAwaitingConfirmationBefore: async () => [],
      findByIdempotencyKey: async (c, k) =>
        [...this.bookings.values()].find(
          (b) => b.customerId === c && b.idempotencyKey === k,
        ) ?? null,
      listByStatusUpdatedBefore: async (st, before) =>
        [...this.bookings.values()].filter(
          (b) => b.status === st && new Date(b.updatedAt) <= before,
        ),
      countByStatusSince: notUsed,
      sumGmvSince: notUsed,
      listTrendRowsSince: async () => [],
      sumFeesSince: notUsed,
      countForCustomer: async (c) =>
        [...this.bookings.values()].filter((b) => b.customerId === c).length,
    };
  }
  offerRepo(): I.IOfferRepository {
    return {
      create: async (o) => {
        const row: R.Offer = {
          ...o,
          id: randomUUID(),
          status: "pending",
          createdAt: now(),
        };
        this.offers.set(row.id, row);
        return row;
      },
      findById: async (id) => this.offers.get(id) ?? null,
      listByBooking: async (b) =>
        [...this.offers.values()].filter((o) => o.bookingId === b),
      listPendingForPro: async (p) =>
        [...this.offers.values()].filter(
          (o) => o.proId === p && o.status === "pending",
        ),
      listExpired: async (n) =>
        [...this.offers.values()].filter(
          (o) => o.status === "pending" && new Date(o.expiresAt) <= n,
        ),
      setStatus: async (id, from, to) => {
        const o = this.offers.get(id);
        if (!o || o.status !== from) return false;
        o.status = to;
        return true;
      },
      setDeclineReason: async () => {},
      cancelPendingForBooking: async (b) => {
        for (const o of this.offers.values())
          if (o.bookingId === b && o.status === "pending")
            o.status = "cancelled";
      },
    };
  }
  messageRepo(): I.IMessageRepository {
    return {
      list: async () => [],
      create: notUsed,
      latestByBookings: async () => [],
    };
  }
  paymentRepo(): I.IPaymentRepository {
    return {
      create: async (p) => {
        const row: R.Payment = {
          ...p,
          id: randomUUID(),
          refundedCents: 0,
          failureReason: null,
          providerPaymentId: null,
          createdAt: now(),
        };
        this.payments.set(row.id, row);
        return row;
      },
      findById: async (id) => this.payments.get(id) ?? null,
      findByProviderRef: async (prov, ref) =>
        [...this.payments.values()].find(
          (p) => p.provider === prov && p.providerRef === ref,
        ) ?? null,
      listByBooking: async (b) =>
        [...this.payments.values()].filter((p) => p.bookingId === b),
      update: async (id, patch) => {
        const p = { ...this.payments.get(id)!, ...patch };
        this.payments.set(id, p);
        return p;
      },
      createRefund: async (r) => {
        const row: R.Refund = { ...r, id: randomUUID(), createdAt: now() };
        this.refunds.push(row);
        return row;
      },
      updateRefund: async (id, patch) => {
        Object.assign(this.refunds.find((r) => r.id === id)!, patch);
      },
      list: notUsed,
      listRefunds: notUsed,
      listForCustomer: async () => [],
    };
  }
  ledgerRepo(): I.ILedgerRepository {
    return {
      add: async (e) => {
        const row: R.LedgerEntry = {
          ...e,
          id: this.ledger.length + 1,
          createdAt: now(),
        };
        this.ledger.push(row);
        return row;
      },
      balance: async (p) => ({
        availableCents: this.ledger
          .filter((e) => e.proId === p && !e.cash)
          .reduce((s, e) => s + e.amountCents, 0),
        pendingCents: 0,
      }),
      hasEntryForBooking: async (b, k) =>
        this.ledger.some((e) => e.bookingId === b && e.kind === k),
      list: notUsed,
      sumSince: async () => 0,
      createPayout: notUsed,
      // Runs without awaiting inside, so like the database function it can't be interleaved.
      requestPayout: async (p) => {
        const available = this.ledger
          .filter((e) => e.proId === p.proId && !e.cash)
          .reduce((sum, e) => sum + e.amountCents, 0);
        if (p.amountCents <= 0 || p.amountCents > available) return null;
        const payout: R.Payout = {
          id: randomUUID(),
          proId: p.proId,
          amountCents: p.amountCents,
          status: p.status,
          method: p.method,
          accountSnapshot: p.accountSnapshot,
          providerRef: null,
          approvedBy: null,
          holdReason: p.holdReason,
          createdAt: now(),
        } as R.Payout;
        this.payouts.set(payout.id, payout);
        this.ledger.push({
          id: this.ledger.length + 1,
          proId: p.proId,
          bookingId: null,
          payoutId: payout.id,
          kind: "payout",
          amountCents: -p.amountCents,
          availableAt: now(),
          note: "Cash out",
          createdAt: now(),
        } as R.LedgerEntry);
        return payout;
      },
      claimPayout: async (id, adminId) => {
        const p = this.payouts.get(id);
        if (!p || !["requested", "on_hold"].includes(p.status)) return null;
        p.status = "approved";
        p.approvedBy = adminId;
        return p;
      },
      findPayout: async (id) => this.payouts.get(id) ?? null,
      updatePayout: async (id, patch) => {
        const p = { ...this.payouts.get(id)!, ...patch };
        this.payouts.set(id, p);
        return p;
      },
      listPayouts: notUsed,
      listSince: async () => [],
      listForBooking: async () => [],
    };
  }
  dueRepo(): I.IDueRepository {
    return {
      add: async (e) => {
        const row: R.DueEntry = { ...e, id: this.due.length + 1, createdAt: now() };
        this.due.push(row);
        return row;
      },
      list: async (p) => this.due.filter((e) => e.proId === p),
      listOwing: async () => [],
      totals: async (since) => {
        const t = { owedCents: 0, collectedCents: 0 };
        for (const e of this.due) {
          t.owedCents += e.amountCents;
          if (e.kind !== "cash_job" && e.amountCents < 0 && new Date(e.createdAt) >= since)
            t.collectedCents -= e.amountCents;
        }
        return t;
      },
      hasCashJobEntry: async (b) =>
        this.due.some((e) => e.bookingId === b && e.kind === "cash_job"),
      createPayment: async (p) => {
        const row: R.DuePayment = { ...p, id: randomUUID(), createdAt: now() };
        this.duePayments.push(row);
        return row;
      },
      updatePayment: async (id, patch) => {
        const row = this.duePayments.find((x) => x.id === id)!;
        Object.assign(row, patch);
        return row;
      },
      findPaymentByProviderRef: async (prov, ref) =>
        this.duePayments.find((x) => x.provider === prov && x.providerRef === ref) ?? null,
      findPendingPayment: async (p) =>
        this.duePayments.find((x) => x.proId === p && x.status === "pending") ?? null,
    };
  }
  promoRepo(): I.IPromoRepository {
    return {
      findByCode: async () => null,
      findById: async () => null,
      list: notUsed,
      create: notUsed,
      setActive: notUsed,
      countRedemptions: async () => 0,
      redeem: async () => true,
      releaseRedemption: async () => {},
      listActiveCredits: async (u) =>
        this.credits.filter(
          (c) => c.userId === u && c.consumedCents < c.amountCents,
        ),
      addCredit: async (c) => {
        const row: R.Credit = {
          id: randomUUID(),
          userId: c.userId,
          amountCents: c.amountCents,
          consumedCents: 0,
          reason: c.reason,
          expiresAt: c.expiresAt,
          createdAt: now(),
        };
        this.credits.push(row);
        return row;
      },
      listAvailable: async () => [],
      consumeCredit: async (id, userId, cents) => {
        const c = this.credits.find((x) => x.id === id && x.userId === userId);
        if (!c || cents <= 0 || c.consumedCents + cents > c.amountCents) return false;
        c.consumedCents += cents;
        return true;
      },
    };
  }
  notificationRepo(): I.INotificationRepository {
    return {
      create: async (n) => {
        const row: R.Notification = {
          ...n,
          id: randomUUID(),
          readAt: null,
          createdAt: now(),
        };
        this.notifications.push(row);
        return row;
      },
      listPushTokens: async () => [],
      list: notUsed,
      markRead: notUsed,
      addPushToken: notUsed,
      removePushTokens: async () => {},
      removeAllPushTokens: async () => {},
    };
  }
}
