import { beforeEach, describe, expect, it } from "vitest";
import pino from "pino";
import { PricingCalculator } from "@bluforce/shared";
import { Memory } from "./fakes";
import { EventBus } from "../src/core/events";
import { SystemClock, type Clock } from "../src/core/clock";
import { AuditService } from "../src/services/AuditService";
import { SettingsService } from "../src/services/SettingsService";
import { NotificationService } from "../src/services/NotificationService";
import { CatalogService } from "../src/services/CatalogService";
import { PricingService } from "../src/services/PricingService";
import { PaymentService } from "../src/services/PaymentService";
import { MatchingService } from "../src/services/MatchingService";
import { BookingPresenter } from "../src/services/BookingPresenter";
import { BookingService } from "../src/services/BookingService";
import { SettlementService } from "../src/services/SettlementService";
import { DueService } from "../src/services/DueService";
import { JobService } from "../src/services/JobService";
import { PaymentProviderRegistry } from "../src/providers/payments/PaymentProvider";
import {
  CashPaymentProvider,
  MockPaymentProvider,
} from "../src/providers/payments/LocalProviders";
import { StorageService } from "../src/providers/storage/StorageService";
import type { Db } from "../src/infra/supabase";

const log = pino({ level: "silent" });
const CUSTOMER = "11111111-1111-4111-8111-111111111111";
const PRO = "22222222-2222-4222-8222-222222222222";
const SERVICE = "33333333-3333-4333-8333-333333333333";
const ADDRESS = "44444444-4444-4444-8444-444444444444";

/** A clock the tests can move forward. */
class TestClock implements Clock {
  offsetMs = 0;
  now() {
    return new Date(Date.now() + this.offsetMs);
  }
  advanceMinutes(n: number) {
    this.offsetMs += n * 60_000;
  }
}

function build(m: Memory, clock: Clock = new SystemClock()) {
  const events = new EventBus(log);
  const audit = new AuditService({
    record: async () => {},
    list: async () => ({ items: [], total: 0 }),
  });
  const settings = new SettingsService(m.settingsRepo(), audit);
  const notifications = new NotificationService(
    m.notificationRepo(),
    m.profileRepo(),
    [],
    log,
  );
  const catalog = new CatalogService(
    m.catalogRepo(),
    m.proRepo(),
    {} as never,
    m.profileRepo(),
  );
  const pricing = new PricingService(
    m.catalogRepo(),
    m.proRepo(),
    m.promoRepo(),
    m.bookingRepo(),
    settings,
    new PricingCalculator(),
    clock,
  );
  const payments = new PaymentService(
    m.paymentRepo(),
    m.bookingRepo(),
    m.profileRepo(),
    new PaymentProviderRegistry([
      new CashPaymentProvider(),
      new MockPaymentProvider(),
    ]),
    events,
    notifications,
    { success: "x", cancel: "y" },
    log,
  );
  const due = new DueService(
    m.dueRepo(),
    m.ledgerRepo(),
    settings,
    new PaymentProviderRegistry([new CashPaymentProvider(), new MockPaymentProvider()]),
    notifications,
    clock,
    log,
  );
  const matching = new MatchingService(
    m.bookingRepo(),
    m.offerRepo(),
    m.proRepo(),
    m.catalogRepo(),
    m.profileRepo(),
    settings,
    notifications,
    events,
    clock,
    log,
    due,
  );
  const presenter = new BookingPresenter(
    m.bookingRepo(),
    m.catalogRepo(),
    m.profileRepo(),
    m.proRepo(),
    m.paymentRepo(),
  );
  const storage = new StorageService({} as Db);
  const bookings = new BookingService(
    m.bookingRepo(),
    m.offerRepo(),
    m.addressRepo(),
    m.proRepo(),
    m.profileRepo(),
    m.promoRepo(),
    m.messageRepo(),
    catalog,
    pricing,
    payments,
    settings,
    notifications,
    presenter,
    storage,
    events,
    clock,
  );
  const settlement = new SettlementService(
    m.bookingRepo(),
    m.ledgerRepo(),
    m.proRepo(),
    payments,
    clock,
    log,
    due,
  );
  const jobs = new JobService(
    m.bookingRepo(),
    m.offerRepo(),
    m.catalogRepo(),
    m.profileRepo(),
    matching,
    presenter,
    notifications,
    storage,
    clock,
  );
  events.on("payment.succeeded", async (e) => {
    if (e.purpose === "booking") await matching.start(e.bookingId);
  });
  events.on("booking.completed", (e) => settlement.settle(e.bookingId));
  events.on("booking.expired", async (e) => {
    await payments.refund(
      e.bookingId,
      await payments.paidTotal(e.bookingId),
      "No pro available",
      null,
    );
  });
  return { bookings, jobs, matching, due, settlement };
}

function seed(m: Memory, opts: { proOnline: boolean }) {
  const base = {
    email: null,
    phone: null,
    avatarUrl: null,
    isCustomer: true,
    isPro: false,
    activeMode: "customer" as const,
    status: "active" as const,
    deletionRequestedAt: null,
    createdAt: new Date().toISOString(),
  };
  m.profiles.set(CUSTOMER, {
    ...base,
    id: CUSTOMER,
    fullName: "Juan Dela Cruz",
  });
  m.profiles.set(PRO, {
    ...base,
    id: PRO,
    fullName: "Mark Anthony Reyes",
    isPro: true,
  });
  m.services.set(SERVICE, {
    id: SERVICE,
    categoryId: "c",
    slug: "aircon-cleaning",
    name: "Aircon cleaning",
    description: "",
    inclusions: [],
    checklist: [],
    basePriceCents: 110_000,
    priceUnit: "unit",
    estDuration: "1–2 h",
    isActive: true,
  });
  m.areas = [
    {
      id: "a",
      name: "Taguig / BGC",
      city: "Taguig",
      centerLat: 14.5509,
      centerLng: 121.0503,
      radiusKm: 6,
      isActive: true,
    },
  ];
  m.addresses.set(ADDRESS, {
    id: ADDRESS,
    userId: CUSTOMER,
    label: "Home",
    line1: "Avida Towers",
    city: "Taguig",
    lat: 14.552,
    lng: 121.051,
    notes: null,
    isDefault: true,
  });
  m.pros.set(PRO, {
    userId: PRO,
    verificationStatus: "approved",
    bio: null,
    yearsExperience: 5,
    ratingAvg: 4.9,
    ratingCount: 10,
    completedJobs: 0,
    offersReceived: 0,
    offersAccepted: 0,
    isOnline: opts.proOnline,
    lastLat: 14.55,
    lastLng: 121.05,
    orientationCompletedAt: null,
    quizScore: null,
    quizPassedAt: null,
    submittedAt: null,
    approvedAt: null,
    suspendedUntil: null,
    suspensionReason: null,
    warnings: 0,
    createdAt: new Date().toISOString(),
  });
  m.rates.push({ proId: PRO, serviceId: SERVICE, priceCents: 110_000 });
}

describe("booking flow (customer ↔ pro ↔ settlement)", () => {
  let m: Memory;
  beforeEach(() => {
    m = new Memory();
  });

  it("runs a cash booking from request to PAID with extra work", async () => {
    seed(m, { proOnline: true });
    const { bookings, jobs } = build(m);

    const { booking } = await bookings.create(CUSTOMER, {
      serviceId: SERVICE,
      quantity: 2,
      addressId: ADDRESS,
      description: "Bedroom unit is weak",
      photoPaths: [],
      paymentMethod: "cash",
      useCredits: true,
    });
    expect(booking.price.totalCents).toBe(239_900);
    expect(m.bookings.get(booking.id)!.status).toBe("MATCHING");

    const [offer] = await jobs.listOffers(PRO);
    expect(offer?.booking.proEarningsCents).toBe(187_000);
    // P3 shows who's asking, but never the street address before the pro accepts.
    expect(offer?.booking).toHaveProperty("customerName");
    expect(offer?.booking.address.line1).toBe(offer?.booking.address.city);
    await jobs.accept(PRO, offer!.id);
    await jobs.enRoute(PRO, booking.id);
    await jobs.arrive(PRO, booking.id);
    await expect(jobs.start(PRO, booking.id, "0000")).rejects.toThrow(
      /start code/,
    );
    await jobs.start(PRO, booking.id, "4821");
    await jobs.requestExtraWork(PRO, booking.id, "Replace capacitor", 65_000);
    const req = m.extra[0]!;
    await bookings.decideExtraWork(CUSTOMER, booking.id, req.id, true);
    await expect(jobs.complete(PRO, booking.id, [])).rejects.toThrow(/after photo/);
    await jobs.complete(PRO, booking.id, [`${PRO}/after.jpg`]);
    const done = await bookings.confirmCompletion(CUSTOMER, booking.id);

    expect(done.status).toBe("PAID");
    const b = m.bookings.get(booking.id)!;
    expect(b.totalCents).toBe(304_900);
    expect(b.proEarningsCents).toBe(187_000 + 55_250);
    // cash: the earnings are recorded as cash (not in the wallet) and BLUFORCE's share becomes the pro's due
    const wallet = m.ledger
      .filter((e) => e.proId === PRO && !e.cash)
      .reduce((s, e) => s + e.amountCents, 0);
    expect(wallet).toBe(0);
    const cashJob = m.ledger.find((e) => e.proId === PRO && e.kind === "job");
    expect(cashJob?.cash).toBe(true);
    expect(cashJob?.amountCents).toBe(b.proEarningsCents);
    const owed = m.due
      .filter((e) => e.proId === PRO)
      .reduce((s, e) => s + e.amountCents, 0);
    expect(owed).toBe(b.totalCents - b.proEarningsCents);
    expect(m.pros.get(PRO)!.completedJobs).toBe(1);
    expect(m.notifications.map((n) => n.kind)).toEqual(
      expect.arrayContaining([
        "job_request",
        "booking_confirmed",
        "pro_arrived",
        "extra_work_requested",
        "job_done_confirm",
      ]),
    );
  });

  it("expires and refunds an online booking when no pro is available", async () => {
    seed(m, { proOnline: false });
    const { bookings } = build(m);
    const { booking } = await bookings.create(CUSTOMER, {
      serviceId: SERVICE,
      quantity: 1,
      addressId: ADDRESS,
      description: "Leaking unit",
      photoPaths: [],
      paymentMethod: "gcash",
      useCredits: true,
    });
    expect(m.bookings.get(booking.id)!.status).toBe("EXPIRED");
    expect(m.refunds[0]?.amountCents).toBe(129_900);
    expect(m.notifications.some((n) => n.kind === "booking_no_pro")).toBe(true);
  });

  it("refunds the customer minus the late fee when cancelling after a pro accepted", async () => {
    seed(m, { proOnline: true });
    const clock = new TestClock();
    const { bookings, jobs } = build(m, clock);
    const { booking } = await bookings.create(CUSTOMER, {
      serviceId: SERVICE,
      quantity: 1,
      addressId: ADDRESS,
      description: "Cleaning",
      photoPaths: [],
      paymentMethod: "card",
      useCredits: true,
    });
    const [offer] = await jobs.listOffers(PRO);
    await jobs.accept(PRO, offer!.id);
    clock.advanceMinutes(6); // past the free-cancel grace
    const cancelled = await bookings.cancel(
      CUSTOMER,
      booking.id,
      "Changed plans",
    );
    expect(cancelled.status).toBe("CANCELLED");
    expect(m.refunds.reduce((s, r) => s + r.amountCents, 0)).toBe(
      129_900 - 10_000,
    );
  });

  it("refuses addresses outside the service area", async () => {
    seed(m, { proOnline: true });
    m.addresses.get(ADDRESS)!.lat = 10.3;
    const { bookings } = build(m);
    await expect(
      bookings.create(CUSTOMER, {
        serviceId: SERVICE,
        quantity: 1,
        addressId: ADDRESS,
        description: "Cleaning",
        photoPaths: [],
        paymentMethod: "cash",
        useCredits: true,
      }),
    ).rejects.toThrow(/don’t serve/);
  });

  async function bookAndAccept(
    m: Memory,
    opts: { method?: "card" | "cash"; scheduledAt?: string; clock?: Clock; key?: string } = {},
  ) {
    seed(m, { proOnline: true });
    const svc = build(m, opts.clock);
    const { booking } = await svc.bookings.create(CUSTOMER, {
      serviceId: SERVICE,
      quantity: 1,
      addressId: ADDRESS,
      description: "Cleaning",
      photoPaths: [],
      paymentMethod: opts.method ?? "card",
      useCredits: true,
      scheduledAt: opts.scheduledAt,
      idempotencyKey: opts.key,
    });
    const [offer] = await svc.jobs.listOffers(PRO);
    await svc.jobs.accept(PRO, offer!.id);
    return { ...svc, booking };
  }

  it("locks the start code after too many wrong tries", async () => {
    const { jobs, booking } = await bookAndAccept(m);
    await jobs.enRoute(PRO, booking.id);
    await jobs.arrive(PRO, booking.id);
    for (let i = 0; i < 4; i++)
      await expect(jobs.start(PRO, booking.id, "0000")).rejects.toThrow(/tries left/);
    await expect(jobs.start(PRO, booking.id, "0000")).rejects.toThrow(/Too many/);
    // even the right code is refused while locked
    await expect(jobs.start(PRO, booking.id, "4821")).rejects.toThrow(/Too many/);
  });

  it("returns the same booking when the same idempotency key is sent twice", async () => {
    seed(m, { proOnline: true });
    const { bookings } = build(m);
    const input = {
      serviceId: SERVICE, quantity: 1, addressId: ADDRESS, description: "Cleaning",
      photoPaths: [], paymentMethod: "card" as const, useCredits: true,
      idempotencyKey: "retry-key-0001",
    };
    const a = await bookings.create(CUSTOMER, input);
    const b = await bookings.create(CUSTOMER, input);
    expect(b.booking.id).toBe(a.booking.id);
    expect(m.bookings.size).toBe(1);
  });

  it("cancels a booking that was never paid after 15 minutes", async () => {
    const clock = new TestClock();
    const { bookings, booking } = await bookAndAccept(m, { method: "cash", clock });
    // pretend the checkout was abandoned
    m.bookings.set(booking.id, { ...m.bookings.get(booking.id)!, status: "REQUESTED", proId: null });
    expect(await bookings.expireUnpaid()).toBe(0);
    clock.advanceMinutes(16);
    expect(await bookings.expireUnpaid()).toBe(1);
    expect(m.bookings.get(booking.id)!.status).toBe("CANCELLED");
  });

  it("declines extra work the customer never answers, and lets the pro withdraw it", async () => {
    const clock = new TestClock();
    const { bookings, jobs, booking } = await bookAndAccept(m, { clock });
    await jobs.enRoute(PRO, booking.id);
    await jobs.arrive(PRO, booking.id);
    await jobs.start(PRO, booking.id, "4821");
    await jobs.requestExtraWork(PRO, booking.id, "Replace capacitor", 65_000);
    clock.advanceMinutes(121);
    expect(await bookings.expireStaleExtraWork()).toBe(1);
    expect(m.bookings.get(booking.id)!.status).toBe("IN_PROGRESS");
    expect(m.extra[0]!.status).toBe("declined");
    await jobs.requestExtraWork(PRO, booking.id, "Replace fan motor", 30_000);
    await jobs.withdrawExtraWork(PRO, booking.id);
    expect(m.bookings.get(booking.id)!.status).toBe("IN_PROGRESS");
    expect(m.extra[1]!.status).toBe("declined");
  });

  it("refuses extra work bigger than the original job", async () => {
    const { jobs, booking } = await bookAndAccept(m);
    await jobs.enRoute(PRO, booking.id);
    await jobs.arrive(PRO, booking.id);
    await jobs.start(PRO, booking.id, "4821");
    await expect(
      jobs.requestExtraWork(PRO, booking.id, "Whole new unit", 500_000),
    ).rejects.toThrow(/more than the original/);
  });

  it("lets the customer withdraw a time change, and drops one the pro ignores", async () => {
    const clock = new TestClock();
    const { bookings, booking } = await bookAndAccept(m, { clock });
    const when = new Date(Date.now() + 3 * 86_400_000).toISOString();
    await bookings.requestReschedule(CUSTOMER, booking.id, when);
    await expect(bookings.requestReschedule(CUSTOMER, booking.id, when)).rejects.toThrow(/already asked/);
    await bookings.withdrawReschedule(CUSTOMER, booking.id);
    expect(m.bookings.get(booking.id)!.status).toBe("ACCEPTED");
    await bookings.requestReschedule(CUSTOMER, booking.id, when);
    clock.advanceMinutes(13 * 60);
    expect(await bookings.expireStaleReschedules()).toBe(1);
    expect(m.bookings.get(booking.id)!.status).toBe("ACCEPTED");
  });

  it("won't let a pro start driving for a job booked days away", async () => {
    const when = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const { jobs, booking } = await bookAndAccept(m, { scheduledAt: when });
    await expect(jobs.enRoute(PRO, booking.id)).rejects.toThrow(/booked for later/);
  });

  it("doesn't charge a late-cancel fee within the grace period after a pro accepts", async () => {
    const { bookings, booking } = await bookAndAccept(m);
    await bookings.cancel(CUSTOMER, booking.id, "Mistake");
    expect(m.refunds.reduce((s, r) => s + r.amountCents, 0)).toBe(129_900);
  });
});
