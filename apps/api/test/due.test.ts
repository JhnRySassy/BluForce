import { beforeEach, describe, expect, it } from "vitest";
import pino from "pino";
import { Memory } from "./fakes";
import { FixedClock } from "../src/core/clock";
import { AuditService } from "../src/services/AuditService";
import { SettingsService } from "../src/services/SettingsService";
import { NotificationService } from "../src/services/NotificationService";
import { DueService } from "../src/services/DueService";
import { PaymentProviderRegistry } from "../src/providers/payments/PaymentProvider";
import { CashPaymentProvider, MockPaymentProvider } from "../src/providers/payments/LocalProviders";
import type { Booking } from "../src/domain/records";

const log = pino({ level: "silent" });
const PRO = "22222222-2222-4222-8222-222222222222";
const DAY = 86_400_000;

/** The ₱350 job from the screenshots: ₱199 service fee, 15% platform fee. */
function cashJob(id: string, over: Partial<Booking> = {}): Booking {
  return {
    id,
    code: `BF-${id}`,
    proId: PRO,
    paymentMethod: "cash",
    jobPriceCents: 35_000,
    serviceFeeCents: 19_900,
    totalCents: 54_900,
    platformFeeCents: 5_250,
    proEarningsCents: 29_750,
    ...over,
  } as Booking;
}

describe("cash due", () => {
  let m: Memory;
  let clock: FixedClock;
  let due: DueService;
  beforeEach(() => {
    m = new Memory();
    m.profiles.set(PRO, { id: PRO, fullName: "Pro", phone: null, email: null } as never);
    clock = new FixedClock(new Date());
    const audit = new AuditService({ record: async () => {}, list: async () => ({ items: [], total: 0 }) });
    const settings = new SettingsService(m.settingsRepo(), audit);
    due = new DueService(
      m.dueRepo(),
      m.ledgerRepo(),
      settings,
      new PaymentProviderRegistry([new CashPaymentProvider(), new MockPaymentProvider()]),
      new NotificationService(m.notificationRepo(), m.profileRepo(), [], log),
      clock,
      log,
    );
  });

  const wallet = () => m.ledger.filter((e) => !e.cash).reduce((s, e) => s + e.amountCents, 0);

  it("turns BLUFORCE's share of a cash job into due, without touching the wallet", async () => {
    await due.recordCashJob(cashJob("a"));
    await due.recordCashJob(cashJob("a")); // idempotent
    expect((await due.state(PRO)).dueCents).toBe(25_150); // ₱52.50 platform fee + ₱199 service fee
    expect(wallet()).toBe(0);
  });

  it("takes the due out of the next online earnings first", async () => {
    await due.recordCashJob(cashJob("a"));
    const taken = await due.applyOffset(PRO, 40_000, "online-job");
    expect(taken).toBe(25_150);
    expect(wallet()).toBe(-25_150); // the settlement adds the +₱400 job entry itself
    expect((await due.state(PRO)).dueCents).toBe(0);
    expect(await due.applyOffset(PRO, 10_000, "next")).toBe(0);
  });

  it("pauses cash jobs at the limit", async () => {
    for (const id of ["a", "b", "c", "d", "e"]) await due.recordCashJob(cashJob(id));
    expect((await due.state(PRO)).dueCents).toBe(125_750);
    expect(await due.isCashPaused(PRO)).toBe(false);
    await due.recordCashJob(cashJob("f"));
    const st = await due.state(PRO);
    expect(st.cashPaused).toBe(true);
    expect(st.pausedReason).toBe("limit");
    expect(m.notifications.some((n) => n.kind === "cash_due_paused")).toBe(true);
  });

  it("pauses cash jobs when the oldest unpaid job passes the days limit", async () => {
    await due.recordCashJob(cashJob("a"));
    m.due[0]!.createdAt = new Date(clock.now().getTime() - 8 * DAY).toISOString();
    expect((await due.state(PRO)).pausedReason).toBe("overdue");
    await due.applyOffset(PRO, 25_150, "online");
    expect(await due.isCashPaused(PRO)).toBe(false);
  });

  it("lets the pro pay the due now (mock gateway pays at once)", async () => {
    await due.recordCashJob(cashJob("a"));
    const out = await due.startPayment(PRO);
    expect(out.payment.status).toBe("paid");
    expect((await due.state(PRO)).dueCents).toBe(0);
    await expect(due.startPayment(PRO)).rejects.toThrow(/don’t owe/);
  });

  it("pays the pro when a BLUFORCE promo cut the cash below their earnings", async () => {
    await due.recordCashJob(cashJob("a", { totalCents: 20_000 }));
    expect((await due.state(PRO)).dueCents).toBe(0);
    expect(wallet()).toBe(9_750);
  });
});
