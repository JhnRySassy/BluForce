import { beforeEach, describe, expect, it } from "vitest";
import pino from "pino";
import { Memory } from "./fakes";
import { FixedClock } from "../src/core/clock";
import { FieldCipher } from "../src/core/crypto";
import { AuditService } from "../src/services/AuditService";
import { SettingsService } from "../src/services/SettingsService";
import { NotificationService } from "../src/services/NotificationService";
import { EarningsService } from "../src/services/EarningsService";
import { PayoutProvider, type PayoutResult } from "../src/providers/payouts/PayoutProvider";
import type * as I from "../src/repositories/interfaces";

const log = pino({ level: "silent" });
const PRO = "22222222-2222-4222-8222-222222222222";
const ADMIN_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ADMIN_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

class CountingProvider extends PayoutProvider {
  readonly name = "counting";
  sent = 0;
  fail = false;
  async send(): Promise<PayoutResult> {
    this.sent++;
    await new Promise((r) => setTimeout(r, 5)); // lets a second request arrive while this one is in flight
    if (this.fail) throw new Error("gateway down");
    return { status: "sent", providerRef: "ref_1" };
  }
}

describe("payouts", () => {
  let m: Memory;
  let provider: CountingProvider;
  let ledger: I.ILedgerRepository;
  let earnings: EarningsService;
  const cipher = new FieldCipher("");

  beforeEach(async () => {
    m = new Memory();
    provider = new CountingProvider();
    ledger = m.ledgerRepo();
    const audit = new AuditService({ record: async () => {}, list: async () => ({ items: [], total: 0 }) });
    const pros = {
      findPayoutAccount: async () => ({
        type: "gcash",
        accountName: "Pro",
        bankName: null,
        accountLast4: "4567",
        accountNumber: cipher.encrypt("09171234567"),
      }),
    } as unknown as I.IProRepository;
    const disputes = { hasOpenForPro: async () => false } as unknown as I.IDisputeRepository;
    earnings = new EarningsService(
      ledger,
      pros,
      disputes,
      new SettingsService(m.settingsRepo(), audit),
      new NotificationService(m.notificationRepo(), m.profileRepo(), [], log),
      provider,
      cipher,
      audit,
      new FixedClock(new Date()),
    );
    await ledger.add({
      proId: PRO,
      bookingId: null,
      payoutId: null,
      kind: "job",
      amountCents: 100_000,
      availableAt: new Date().toISOString(),
      note: "Job",
    } as never);
  });

  const balance = async () => (await ledger.balance(PRO)).availableCents;

  it("two cash-outs at the same moment can't spend the same balance", async () => {
    const results = await Promise.allSettled([
      earnings.cashOut(PRO, 100_000),
      earnings.cashOut(PRO, 100_000),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(m.payouts.size).toBe(1);
    expect(await balance()).toBe(0);
  });

  it("two admins approving the same payout send it only once", async () => {
    const payout = await earnings.cashOut(PRO, 100_000);
    const results = await Promise.allSettled([
      earnings.approvePayout(ADMIN_A, payout.id),
      earnings.approvePayout(ADMIN_B, payout.id),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(provider.sent).toBe(1);
  });

  it("returns the money to the balance when the provider fails", async () => {
    const payout = await earnings.cashOut(PRO, 100_000);
    provider.fail = true;
    await expect(earnings.approvePayout(ADMIN_A, payout.id)).rejects.toThrow("gateway down");
    expect(m.payouts.get(payout.id)?.status).toBe("failed");
    expect(await balance()).toBe(100_000);
  });

  it("does not return the money when it was sent but saving the result failed", async () => {
    const payout = await earnings.cashOut(PRO, 100_000);
    const real = ledger.updatePayout.bind(ledger);
    ledger.updatePayout = async () => {
      throw new Error("db hiccup");
    };
    await expect(earnings.approvePayout(ADMIN_A, payout.id)).resolves.toBeTruthy();
    ledger.updatePayout = real;
    expect(provider.sent).toBe(1);
    expect(await balance()).toBe(0); // no reversal: the pro really was paid
  });
});
