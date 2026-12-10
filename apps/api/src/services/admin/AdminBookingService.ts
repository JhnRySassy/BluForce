import type { BookingStatus } from "@bluforce/shared";
import type {
  IBookingRepository,
  IMessageRepository,
  IPaymentRepository,
} from "../../repositories/interfaces";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
} from "../../core/errors";
import type { BookingPresenter } from "../BookingPresenter";
import type { BookingService } from "../BookingService";
import type { MatchingService } from "../MatchingService";
import type { PaymentService } from "../PaymentService";
import type { AuditService } from "../AuditService";
import type { EventBus } from "../../core/events";

/** W3 / W3b: search, inspect and intervene on bookings. */
export class AdminBookingService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly messages: IMessageRepository,
    private readonly payments: IPaymentRepository,
    private readonly presenter: BookingPresenter,
    private readonly bookingService: BookingService,
    private readonly matching: MatchingService,
    private readonly paymentService: PaymentService,
    private readonly audit: AuditService,
    private readonly events: EventBus,
  ) {}

  async list(q: {
    page: number;
    pageSize: number;
    filter?: "live" | "disputed" | "done";
    search?: string;
  }) {
    const map: Record<string, BookingStatus[]> = {
      live: [
        "REQUESTED",
        "MATCHING",
        "ACCEPTED",
        "RESCHEDULE_REQUESTED",
        "EN_ROUTE",
        "ARRIVED",
        "IN_PROGRESS",
        "EXTRA_WORK_PENDING",
        "AWAITING_CONFIRMATION",
      ],
      disputed: ["DISPUTED"],
      done: ["COMPLETED", "PAID"],
    };
    const res = await this.bookings.list({
      page: q.page,
      pageSize: q.pageSize,
      statuses: q.filter ? map[q.filter] : undefined,
      search: q.search,
    });
    return {
      items: await Promise.all(
        res.items.map((b) => this.presenter.present(b, "admin")),
      ),
      total: res.total,
      page: q.page,
      pageSize: q.pageSize,
    };
  }

  async detail(id: string) {
    const b = assertFound(await this.bookings.findById(id), "Booking");
    const [dto, messages, payments] = await Promise.all([
      this.presenter.present(b, "admin"),
      this.messages.list(id, 200),
      this.payments.listByBooking(id),
    ]);
    return {
      ...dto,
      messages,
      payments: payments.map((p) => ({
        id: p.id,
        purpose: p.purpose,
        method: p.method,
        provider: p.provider,
        amountCents: p.amountCents,
        refundedCents: p.refundedCents,
        status: p.status,
        createdAt: p.createdAt,
      })),
    };
  }

  async cancel(adminId: string, id: string, reason: string, refund: boolean) {
    const b = assertFound(await this.bookings.findById(id), "Booking");
    if (["PAID", "CANCELLED", "EXPIRED", "COMPLETED"].includes(b.status))
      throw new BusinessRuleError(
        "cannot_cancel",
        "This booking is already closed.",
      );
    const updated = await this.bookings.transition(
      id,
      b.status,
      "CANCELLED",
      { id: adminId, role: "admin" },
      reason,
      { cancelledReason: reason, cancelledBy: adminId },
    );
    if (!updated)
      throw new ConflictError("The booking changed. Refresh and try again.");
    const refunded = refund
      ? await this.bookingService.cleanupAfterCancel(b, 0, reason, adminId)
      : 0;
    await this.events.emit("booking.cancelled", {
      bookingId: id,
      refundCents: refunded,
      actorId: adminId,
    });
    await this.audit.record(adminId, "booking.cancel", "booking", id, {
      reason,
      refunded,
    });
    return this.detail(id);
  }

  async refund(
    adminId: string,
    id: string,
    amountCents: number,
    reason: string,
  ) {
    const refunded = await this.paymentService.refund(
      id,
      amountCents,
      reason,
      adminId,
    );
    await this.audit.record(adminId, "booking.refund", "booking", id, {
      amountCents: refunded,
      reason,
    });
    return this.detail(id);
  }

  async reassign(adminId: string, id: string) {
    await this.matching.rematch(
      id,
      { id: adminId, role: "admin" },
      "Reassigned by support",
    );
    await this.audit.record(adminId, "booking.reassign", "booking", id);
    return this.detail(id);
  }
}
