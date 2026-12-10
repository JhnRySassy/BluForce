import type { PaymentMethod } from "@bluforce/shared";
import type {
  IBookingRepository,
  IPaymentRepository,
  IProfileRepository,
} from "../repositories/interfaces";
import type { PaymentProviderRegistry } from "../providers/payments/PaymentProvider";
import type { EventBus } from "../core/events";
import type { Logger } from "../core/logger";
import { assertFound, BusinessRuleError } from "../core/errors";
import type { Booking, Payment, PaymentPurpose } from "../domain/records";
import type { NotificationService } from "./NotificationService";

/** Orchestrates gateways: charges, webhooks, refunds. Publishes payment events instead of calling other services. */
export class PaymentService {
  constructor(
    private readonly payments: IPaymentRepository,
    private readonly bookings: IBookingRepository,
    private readonly profiles: IProfileRepository,
    private readonly providers: PaymentProviderRegistry,
    private readonly events: EventBus,
    private readonly notifications: NotificationService,
    private readonly urls: { success: string; cancel: string },
    private readonly log: Logger,
  ) {}

  /** Gateway events for payments that aren't booking payments (a pro paying their cash due). */
  private otherHandler:
    | ((
        provider: string,
        event:
          | { type: "payment.paid"; providerRef: string; providerPaymentId: string | null }
          | { type: "payment.failed"; providerRef: string },
      ) => Promise<boolean>)
    | null = null;
  onOtherPayments(h: NonNullable<PaymentService["otherHandler"]>): void {
    this.otherHandler = h;
  }

  /** Creates a payment for a booking and returns the checkout link (null for cash or instant mock payments). */
  async charge(
    booking: Booking,
    purpose: PaymentPurpose,
    amountCents: number,
    method: PaymentMethod = booking.paymentMethod,
  ): Promise<Payment> {
    const provider = this.providers.forMethod(method);
    const customer = await this.profiles.findById(booking.customerId);
    let payment = await this.payments.create({
      bookingId: booking.id,
      provider: provider.name,
      providerRef: null,
      method,
      purpose,
      amountCents,
      status: "pending",
      checkoutUrl: null,
    });
    if (amountCents === 0) {
      payment = await this.payments.update(payment.id, { status: "paid" });
      await this.events.emit("payment.succeeded", {
        paymentId: payment.id,
        bookingId: booking.id,
        purpose,
        amountCents: 0,
      });
      return payment;
    }
    const result = await provider.createCheckout({
      paymentId: payment.id,
      bookingCode: booking.code,
      amountCents,
      method,
      description:
        purpose === "booking"
          ? `Booking ${booking.code}`
          : purpose === "extra_work"
            ? `Extra work · ${booking.code}`
            : purpose === "tip"
              ? `Tip · ${booking.code}`
              : `Cancellation fee · ${booking.code}`,
      customer: {
        name: customer?.fullName ?? null,
        email: customer?.email ?? null,
        phone: customer?.phone ?? null,
      },
      successUrl: this.urls.success,
      cancelUrl: this.urls.cancel,
    });
    payment = await this.payments.update(payment.id, {
      providerRef: result.providerRef,
      checkoutUrl: result.checkoutUrl,
      status: result.status,
      providerPaymentId: result.providerPaymentId ?? null,
    });
    if (result.status === "paid" || result.status === "cash_due") {
      await this.events.emit("payment.succeeded", {
        paymentId: payment.id,
        bookingId: booking.id,
        purpose,
        amountCents,
      });
    }
    return payment;
  }

  /** Gateway webhook entry point. Idempotent: replays of the same event are ignored. */
  async handleWebhook(
    providerName: string,
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<void> {
    const event = this.providers
      .byName(providerName)
      .parseWebhook(rawBody, headers);
    if (event.type === "ignored") return;
    const payment = await this.payments.findByProviderRef(
      providerName,
      event.providerRef,
    );
    if (!payment) {
      if (this.otherHandler && (await this.otherHandler(providerName, event)))
        return;
      this.log.warn({ event }, "webhook for unknown payment");
      return;
    }
    if (event.type === "payment.paid") {
      if (payment.status === "paid") return;
      await this.payments.update(payment.id, {
        status: "paid",
        providerPaymentId: event.providerPaymentId,
      });
      await this.events.emit("payment.succeeded", {
        paymentId: payment.id,
        bookingId: payment.bookingId,
        purpose: payment.purpose,
        amountCents: payment.amountCents,
      });
    } else {
      if (payment.status === "failed" || payment.status === "paid") return;
      await this.payments.update(payment.id, {
        status: "failed",
        failureReason: event.reason,
      });
      await this.events.emit("payment.failed", {
        paymentId: payment.id,
        bookingId: payment.bookingId,
        reason: event.reason,
      });
      const booking = await this.bookings.findById(payment.bookingId);
      if (booking)
        await this.notifications.notify(
          booking.customerId,
          "payment_failed",
          { reason: event.reason },
          { bookingId: booking.id },
        );
    }
  }

  /** Refunds up to `amountCents` across the booking's paid payments, newest first. Returns the amount refunded. */
  async refund(
    bookingId: string,
    amountCents: number,
    reason: string,
    actorId: string | null,
  ): Promise<number> {
    if (amountCents <= 0) return 0;
    const booking = assertFound(
      await this.bookings.findById(bookingId),
      "Booking",
    );
    const paid = (await this.payments.listByBooking(bookingId))
      .filter((p) => p.status === "paid" || p.status === "partially_refunded")
      .reverse();
    let remaining = amountCents;
    for (const p of paid) {
      if (remaining <= 0) break;
      const refundable = p.amountCents - p.refundedCents;
      const cents = Math.min(refundable, remaining);
      if (cents <= 0) continue;
      const row = await this.payments.createRefund({
        paymentId: p.id,
        amountCents: cents,
        reason,
        status: "pending",
        providerRef: null,
        createdBy: actorId,
      });
      try {
        const res = await this.providers
          .byName(p.provider)
          .refund({
            providerRef: p.providerRef ?? "",
            providerPaymentId: p.providerPaymentId,
            amountCents: cents,
            reason,
          });
        await this.payments.updateRefund(row.id, {
          status: res.status === "succeeded" ? "succeeded" : "pending",
          providerRef: res.providerRef,
        });
        const refunded = p.refundedCents + cents;
        await this.payments.update(p.id, {
          refundedCents: refunded,
          status: refunded >= p.amountCents ? "refunded" : "partially_refunded",
        });
        remaining -= cents;
      } catch (err) {
        await this.payments.updateRefund(row.id, { status: "failed" });
        this.log.error({ err, paymentId: p.id }, "refund failed");
        throw new BusinessRuleError(
          "refund_failed",
          "The refund couldn’t be processed. Try again or refund manually.",
        );
      }
    }
    const done = amountCents - remaining;
    if (done > 0)
      await this.notifications.notify(
        booking.customerId,
        "refund_issued",
        { amount: done, code: booking.code },
        { bookingId },
      );
    return done;
  }

  /** Total collected online for a booking (excludes cash). */
  async paidTotal(bookingId: string): Promise<number> {
    return (await this.payments.listByBooking(bookingId))
      .filter((p) => p.status === "paid" || p.status === "partially_refunded")
      .reduce((s, p) => s + p.amountCents - p.refundedCents, 0);
  }

  async markCashCollected(bookingId: string): Promise<void> {
    for (const p of await this.payments.listByBooking(bookingId))
      if (p.status === "cash_due")
        await this.payments.update(p.id, { status: "cash_collected" });
  }

  async voidPending(bookingId: string): Promise<void> {
    for (const p of await this.payments.listByBooking(bookingId))
      if (p.status === "pending" || p.status === "cash_due")
        await this.payments.update(p.id, {
          status: "failed",
          failureReason: "Booking cancelled",
        });
  }

  latestFor(bookingId: string) {
    return this.payments.listByBooking(bookingId);
  }
}
