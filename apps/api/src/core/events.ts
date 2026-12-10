import type { Logger } from "./logger";

/** Domain events. Services publish; other services subscribe in the composition root (no circular imports). */
export interface DomainEvents {
  "payment.succeeded": {
    paymentId: string;
    bookingId: string;
    purpose: "booking" | "extra_work" | "tip" | "cancellation_fee";
    amountCents: number;
  };
  "payment.failed": { paymentId: string; bookingId: string; reason: string };
  "booking.expired": { bookingId: string };
  "booking.cancelled": {
    bookingId: string;
    refundCents: number;
    actorId: string | null;
  };
  "booking.completed": { bookingId: string };
}
type Handler<K extends keyof DomainEvents> = (
  payload: DomainEvents[K],
) => Promise<void> | void;

export class EventBus {
  private readonly handlers = new Map<keyof DomainEvents, Handler<any>[]>();
  constructor(private readonly log?: Logger) {}

  on<K extends keyof DomainEvents>(event: K, handler: Handler<K>): void {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
  }

  /** Runs handlers in order and awaits them; a failing handler is logged and does not stop the others. */
  async emit<K extends keyof DomainEvents>(
    event: K,
    payload: DomainEvents[K],
  ): Promise<void> {
    for (const h of this.handlers.get(event) ?? []) {
      try {
        await h(payload);
      } catch (err) {
        this.log?.error({ err, event, payload }, "event handler failed");
      }
    }
  }
}
