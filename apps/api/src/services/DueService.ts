import type { DueDTO } from "@bluforce/shared";
import type { IDueRepository, ILedgerRepository } from "../repositories/interfaces";
import type { PaymentProviderRegistry } from "../providers/payments/PaymentProvider";
import type { Booking, DueEntry, DuePayment } from "../domain/records";
import type { Clock } from "../core/clock";
import type { Logger } from "../core/logger";
import { BusinessRuleError } from "../core/errors";
import type { NotificationService } from "./NotificationService";
import type { SettingsService } from "./SettingsService";

const DAY = 86_400_000;

export interface DueState {
  dueCents: number;
  dueSince: Date | null;
  payBy: Date | null;
  cashPaused: boolean;
  pausedReason: "limit" | "overdue" | null;
}

/**
 * Cash jobs (owner's rules, Dec 2026):
 * - The wallet holds online earnings only. A cash job's earnings are recorded as `cash` and never enter the wallet.
 * - What the pro keeps in cash that belongs to BLUFORCE (platform fee + service fee) becomes the pro's due.
 * - The due is paid by deduction from the next online earnings, or by the pro with GCash / bank ("Pay now").
 * - When the due reaches `dueLimitCents` or stays unpaid past `dueMaxDays`, the pro gets online jobs only.
 */
export class DueService {
  constructor(
    private readonly due: IDueRepository,
    private readonly ledger: ILedgerRepository,
    private readonly settings: SettingsService,
    private readonly providers: PaymentProviderRegistry,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
    private readonly log: Logger,
    private readonly urls: { success: string; cancel: string } = { success: "", cancel: "" },
  ) {}

  /** Settles the money side of a completed cash job. Idempotent per booking. */
  async recordCashJob(b: Booking, earnedCents = b.proEarningsCents): Promise<void> {
    if (!b.proId || (await this.due.hasCashJobEntry(b.id))) return;
    // What the customer handed over minus what the pro earned. Usually platform fee + service fee.
    // It is negative only when a BLUFORCE-funded promo or credits cut the cash below the pro's earnings.
    const share = b.totalCents - earnedCents;
    const before = await this.state(b.proId);
    await this.due.add({
      proId: b.proId,
      bookingId: b.id,
      duePaymentId: null,
      kind: "cash_job",
      amountCents: Math.max(0, share),
      note: `Cash job ${b.code}`,
    });
    if (share < 0) {
      // BLUFORCE owes the pro the promo it funded: pay it into the wallet like online earnings.
      await this.ledger.add({
        proId: b.proId,
        bookingId: b.id,
        payoutId: null,
        kind: "adjustment",
        amountCents: -share,
        availableAt: this.clock.now().toISOString(),
        note: `Promo covered by BLUFORCE · ${b.code}`,
      });
      await this.applyOffset(b.proId, -share, b.id);
    }
    const after = await this.state(b.proId);
    if (after.cashPaused && !before.cashPaused)
      await this.notifications.notify(b.proId, "cash_due_paused", { amount: after.dueCents });
  }

  /** Called after online money lands in the wallet: the cash due is taken out of it first. */
  async applyOffset(proId: string, earnedCents: number, bookingId: string | null): Promise<number> {
    if (earnedCents <= 0) return 0;
    const { dueCents } = await this.state(proId);
    const take = Math.min(dueCents, earnedCents);
    if (take <= 0) return 0;
    await this.ledger.add({
      proId,
      bookingId,
      payoutId: null,
      kind: "adjustment",
      amountCents: -take,
      availableAt: this.clock.now().toISOString(),
      note: "Paid toward cash due",
    });
    await this.due.add({
      proId,
      bookingId,
      duePaymentId: null,
      kind: "offset",
      amountCents: -take,
      note: "From online earnings",
    });
    return take;
  }

  async isCashPaused(proId: string): Promise<boolean> {
    return (await this.state(proId)).cashPaused;
  }

  async state(proId: string): Promise<DueState> {
    return this.compute(await this.due.list(proId));
  }

  async summary(proId: string): Promise<DueDTO> {
    const [entries, pending, s] = await Promise.all([
      this.due.list(proId),
      this.due.findPendingPayment(proId),
      this.settings.get(),
    ]);
    const st = await this.compute(entries, s);
    const title = (e: DueEntry) =>
      e.kind === "cash_job"
        ? e.note ?? "Cash job"
        : e.kind === "offset"
          ? "Taken from online earnings"
          : e.kind === "payment"
            ? "You paid"
            : e.note ?? "Adjustment";
    return {
      dueCents: st.dueCents,
      limitCents: s.dueLimitCents,
      maxDays: s.dueMaxDays,
      dueSince: st.dueSince?.toISOString() ?? null,
      payBy: st.payBy?.toISOString() ?? null,
      cashPaused: st.cashPaused,
      pausedReason: st.pausedReason,
      pendingPayment: pending
        ? { id: pending.id, amountCents: pending.amountCents, checkoutUrl: pending.checkoutUrl }
        : null,
      recent: entries
        .filter((e) => e.amountCents !== 0)
        .slice(-10)
        .reverse()
        .map((e) => ({
          id: String(e.id),
          kind: e.kind,
          title: title(e),
          amountCents: e.amountCents,
          at: e.createdAt,
          bookingId: e.bookingId,
        })),
    };
  }

  /** "Pay now": opens a GCash / bank checkout for the whole due. */
  async startPayment(
    proId: string,
    method: "gcash" | "card" | "paymaya" = "gcash",
  ): Promise<{ payment: DuePayment; checkoutUrl: string | null }> {
    const { dueCents } = await this.state(proId);
    if (dueCents <= 0) throw new BusinessRuleError("nothing_due", "You don’t owe anything right now.");
    const pending = await this.due.findPendingPayment(proId);
    if (pending && pending.amountCents === dueCents && pending.checkoutUrl)
      return { payment: pending, checkoutUrl: pending.checkoutUrl };
    if (pending) await this.due.updatePayment(pending.id, { status: "failed" });
    const provider = this.providers.forMethod(method);
    let payment = await this.due.createPayment({
      proId,
      amountCents: dueCents,
      method,
      provider: provider.name,
      providerRef: null,
      providerPaymentId: null,
      checkoutUrl: null,
      status: "pending",
    });
    const res = await provider.createCheckout({
      paymentId: payment.id,
      bookingCode: "CASH-DUE",
      amountCents: dueCents,
      method,
      description: "BLUFORCE cash due",
      customer: { name: null, email: null, phone: null },
      successUrl: this.urls.success,
      cancelUrl: this.urls.cancel,
    });
    payment = await this.due.updatePayment(payment.id, {
      providerRef: res.providerRef,
      checkoutUrl: res.checkoutUrl,
      providerPaymentId: res.providerPaymentId ?? null,
    });
    if (res.status === "paid") {
      await this.markPaid(payment, res.providerPaymentId ?? null);
      return { payment: { ...payment, status: "paid" }, checkoutUrl: null };
    }
    return { payment, checkoutUrl: res.checkoutUrl };
  }

  /** Gateway webhook for a due payment. Returns false when the reference isn't a due payment. */
  async handleGatewayEvent(
    provider: string,
    event: { type: "payment.paid"; providerRef: string; providerPaymentId: string | null } | { type: "payment.failed"; providerRef: string },
  ): Promise<boolean> {
    const p = await this.due.findPaymentByProviderRef(provider, event.providerRef);
    if (!p) return false;
    if (event.type === "payment.paid") await this.markPaid(p, event.providerPaymentId);
    else if (p.status === "pending") await this.due.updatePayment(p.id, { status: "failed" });
    return true;
  }

  private async markPaid(p: DuePayment, providerPaymentId: string | null): Promise<void> {
    if (p.status === "paid") return;
    await this.due.updatePayment(p.id, { status: "paid", providerPaymentId });
    await this.due.add({
      proId: p.proId,
      bookingId: null,
      duePaymentId: p.id,
      kind: "payment",
      amountCents: -p.amountCents,
      note: `Paid with ${p.method === "gcash" ? "GCash" : p.method}`,
    });
    await this.notifications.notify(p.proId, "cash_due_paid", { amount: p.amountCents });
    this.log.info({ proId: p.proId, amountCents: p.amountCents }, "cash due paid");
  }

  /** Running due, and the date of the oldest cash job still unpaid (first in, first out). */
  private async compute(entries: DueEntry[], s?: { dueLimitCents: number; dueMaxDays: number }): Promise<DueState> {
    const rules = s ?? (await this.settings.get());
    const open: { cents: number; at: Date }[] = [];
    let credit = 0;
    for (const e of entries) {
      if (e.amountCents > 0) {
        let cents = e.amountCents;
        const use = Math.min(credit, cents);
        credit -= use;
        cents -= use;
        if (cents > 0) open.push({ cents, at: new Date(e.createdAt) });
      } else {
        let pay = -e.amountCents;
        while (pay > 0 && open.length) {
          const first = open[0]!;
          const use = Math.min(pay, first.cents);
          first.cents -= use;
          pay -= use;
          if (first.cents === 0) open.shift();
        }
        credit += pay;
      }
    }
    const dueCents = open.reduce((t, o) => t + o.cents, 0);
    const dueSince = open[0]?.at ?? null;
    const payBy = dueSince ? new Date(dueSince.getTime() + rules.dueMaxDays * DAY) : null;
    const overLimit = dueCents > 0 && dueCents >= rules.dueLimitCents;
    const overdue = !!payBy && this.clock.now() > payBy;
    return {
      dueCents,
      dueSince,
      payBy,
      cashPaused: overLimit || overdue,
      pausedReason: overLimit ? "limit" : overdue ? "overdue" : null,
    };
  }
}
