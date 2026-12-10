import type {
  IBookingRepository,
  ILedgerRepository,
  IProRepository,
} from "../repositories/interfaces";
import type { Clock } from "../core/clock";
import type { Logger } from "../core/logger";
import type { PaymentService } from "./PaymentService";

/**
 * COMPLETED → PAID: writes the pro's earnings to the ledger. For cash jobs the pro already holds the customer's money,
 * so an adjustment deducts it; the balance then shows what the pro owes or is owed.
 */
export class SettlementService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly ledger: ILedgerRepository,
    private readonly pros: IProRepository,
    private readonly payments: PaymentService,
    private readonly clock: Clock,
    private readonly log: Logger,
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
    await this.ledger.add({
      proId: b.proId,
      bookingId: b.id,
      payoutId: null,
      kind: "job",
      amountCents: earnings,
      availableAt: now,
      note: opts.note ?? `Job ${b.code}`,
    });
    if (b.paymentMethod === "cash") {
      await this.ledger.add({
        proId: b.proId,
        bookingId: b.id,
        payoutId: null,
        kind: "adjustment",
        amountCents: -b.totalCents,
        availableAt: now,
        note: `Cash collected · ${b.code}`,
      });
      await this.payments.markCashCollected(b.id);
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
  }
}
