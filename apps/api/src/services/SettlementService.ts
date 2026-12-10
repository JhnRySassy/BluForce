import type {
  IBookingRepository,
  ILedgerRepository,
  IProRepository,
} from "../repositories/interfaces";
import type { Clock } from "../core/clock";
import type { Logger } from "../core/logger";
import type { PaymentService } from "./PaymentService";
import type { DueService } from "./DueService";

/**
 * COMPLETED → PAID: writes the pro's earnings to the ledger.
 * Online jobs: the earnings go into the wallet, and any cash due is taken out of them first.
 * Cash jobs: the pro already holds the money, so the earnings are recorded as `cash` (history and charts only,
 * never the wallet) and BLUFORCE's share (platform fee + service fee) becomes the pro's cash due.
 */
export class SettlementService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly ledger: ILedgerRepository,
    private readonly pros: IProRepository,
    private readonly payments: PaymentService,
    private readonly clock: Clock,
    private readonly log: Logger,
    private readonly due?: DueService,
  ) {}

  async settle(
    bookingId: string,
    opts: { earningsOverrideCents?: number; note?: string } = {},
  ): Promise<void> {
    const b = await this.bookings.findById(bookingId);
    if (!b || b.status !== "COMPLETED" || !b.proId) return;
    if (await this.ledger.hasEntryForBooking(b.id, "job")) return; // idempotent
    const now = this.clock.now().toISOString();
    const earnings = opts.earningsOverrideCents ?? b.proEarningsCents;
    const cash = b.paymentMethod === "cash";
    await this.ledger.add({
      proId: b.proId,
      bookingId: b.id,
      payoutId: null,
      kind: "job",
      amountCents: earnings,
      availableAt: now,
      note: opts.note ?? `Job ${b.code}`,
      cash,
    });
    if (cash) {
      await this.payments.markCashCollected(b.id);
      await this.due?.recordCashJob(b, earnings);
    } else {
      await this.due?.applyOffset(b.proId, earnings, b.id);
    }
    await this.pros.incrementStats(b.proId, { completedJobs: 1 });
    const paid = await this.bookings.transition(
      b.id,
      "COMPLETED",
      "PAID",
      { id: null, role: "system" },
      "Earnings released",
    );
    if (!paid)
      this.log.warn({ bookingId }, "settlement: booking moved before PAID");
  }

  async recordTip(bookingId: string, amountCents: number): Promise<void> {
    const b = await this.bookings.findById(bookingId);
    if (!b?.proId || amountCents <= 0) return;
    await this.ledger.add({
      proId: b.proId,
      bookingId,
      payoutId: null,
      kind: "tip",
      amountCents,
      availableAt: this.clock.now().toISOString(),
      note: `Tip · ${b.code}`,
    });
    await this.due?.applyOffset(b.proId, amountCents, bookingId);
  }
}
