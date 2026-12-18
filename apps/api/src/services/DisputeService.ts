import type { DisputeDTO, ResolveDisputeInput } from "@bluforce/shared";
import { bookingStateMachine, PricingCalculator } from "@bluforce/shared";
import type {
  IBookingRepository,
  IDisputeRepository,
  IProfileRepository,
  IProRepository,
} from "../repositories/interfaces";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
} from "../core/errors";
import type { Clock } from "../core/clock";
import type {
  Booking,
  Dispute,
  DisputeType,
  PageQuery,
} from "../domain/records";
import type { AuditService } from "./AuditService";
import type { BookingService } from "./BookingService";
import type { NotificationService } from "./NotificationService";
import type { PaymentService } from "./PaymentService";
import type { SettlementService } from "./SettlementService";
import type { SettingsService } from "./SettingsService";
import type { ProDisciplineService } from "./ProDisciplineService";

/** One queue for disputes (H4), customer reports (I15), pro reports (P4f) and safety reports (H7) — W4. */
export class DisputeService {
  private readonly calc = new PricingCalculator();
  constructor(
    private readonly disputes: IDisputeRepository,
    private readonly bookings: IBookingRepository,
    private readonly profiles: IProfileRepository,
    private readonly pros: IProRepository,
    private readonly bookingService: BookingService,
    private readonly payments: PaymentService,
    private readonly settlement: SettlementService,
    private readonly settings: SettingsService,
    private readonly discipline: ProDisciplineService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async open(
    userId: string,
    bookingId: string,
    input: {
      type: DisputeType;
      reason: string;
      details: string;
      photoPaths?: string[];
    },
  ): Promise<DisputeDTO> {
    const b = assertFound(await this.bookings.findById(bookingId), "Booking");
    const isCustomer = b.customerId === userId,
      isPro = b.proId === userId;
    if (!isCustomer && !isPro)
      throw new ForbiddenError("You’re not part of this booking.");
    if (input.type === "pro_report" && !isPro)
      throw new ForbiddenError("Only the pro can file a pro report.");
    if (input.type === "customer_report" && !isCustomer)
      throw new ForbiddenError("Only the customer can file this report.");
    if (input.type === "dispute") {
      if (!isCustomer)
        throw new ForbiddenError("Only the customer can dispute a job.");
      if (await this.disputes.hasOpenForBooking(bookingId))
        throw new ConflictError(
          "There’s already an open case for this booking.",
        );
      if (!bookingStateMachine.can(b.status, "DISPUTED", "customer"))
        throw new BusinessRuleError(
          "cannot_dispute",
          "You can dispute a job once the pro has arrived, while it’s in progress or waiting for your confirmation.",
        );
      const moved = await this.bookings.transition(
        bookingId,
        b.status,
        "DISPUTED",
        { id: userId, role: "customer" },
        input.reason,
      );
      if (!moved)
        throw new BusinessRuleError(
          "cannot_dispute",
          "You can dispute a job while it’s in progress or waiting for your confirmation.",
        );
    }
    const photoPaths = (input.photoPaths ?? []).filter(
      (p) => p.startsWith(`${userId}/`) && !p.includes(".."),
    );
    const d = await this.disputes.create({
      bookingId,
      type: input.type,
      openedBy: userId,
      reason: input.reason,
      details: input.details,
      photoPaths,
    });
    return this.present(d, b);
  }

  async list(q: PageQuery & { status?: string; type?: string }) {
    const res = await this.disputes.list(q);
    const items = await Promise.all(
      res.items.map(async (d) =>
        this.present(d, await this.bookings.findById(d.bookingId)),
      ),
    );
    return { ...res, items };
  }

  async get(id: string): Promise<DisputeDTO> {
    const d = assertFound(await this.disputes.findById(id), "Case");
    return this.present(d, await this.bookings.findById(d.bookingId));
  }

  /** Applies the admin's decision and tells both sides (Inbox). Every resolution is audited. */
  async resolve(
    adminId: string,
    id: string,
    input: ResolveDisputeInput,
  ): Promise<DisputeDTO> {
    const d = assertFound(await this.disputes.findById(id), "Case");
    if (d.status !== "open")
      throw new ConflictError("This case is already resolved.");
    const b = assertFound(await this.bookings.findById(d.bookingId), "Booking");
    const actor = { id: adminId, role: "admin" };
    let refundCents: number | null = null;

    switch (input.resolution) {
      case "release_to_pro":
        await this.completeFromDispute(b, actor, "Released to pro");
        await this.settlement.settle(b.id);
        break;
      case "full_refund":
        refundCents = await this.payments.refund(
          b.id,
          await this.payments.paidTotal(b.id),
          input.note,
          adminId,
        );
        await this.completeFromDispute(b, actor, "Refunded in full");
        await this.settlement.settle(b.id, {
          earningsOverrideCents: 0,
          note: `Refunded · ${b.code}`,
        });
        break;
      case "partial_refund": {
        const amount = Math.min(input.refundCents ?? 0, b.totalCents);
        if (amount <= 0)
          throw new BusinessRuleError(
            "refund_required",
            "Enter the refund amount.",
          );
        refundCents = await this.payments.refund(
          b.id,
          amount,
          input.note,
          adminId,
        );
        const s = await this.settings.get();
        const remainingJob = Math.max(0, b.jobPriceCents - amount);
        await this.completeFromDispute(b, actor, `Partial refund ${amount}`);
        await this.settlement.settle(b.id, {
          earningsOverrideCents: this.calc.splitExtraWork(
            remainingJob,
            s.platformFeeBps,
          ).proEarningsCents,
          note: `Partial refund · ${b.code}`,
        });
        break;
      }
      case "free_revisit":
        await this.completeFromDispute(b, actor, "Free revisit scheduled");
        await this.settlement.settle(b.id);
        break;
      case "warn_pro":
        if (b.proId) await this.discipline.warn(adminId, b.proId, input.note);
        break;
      case "suspend_pro":
        if (b.proId)
          await this.discipline.suspend(adminId, b.proId, input.note, 7);
        break;
      case "no_show_fee": {
        const s = await this.settings.get();
        if (
          ["ACCEPTED", "EN_ROUTE", "ARRIVED", "RESCHEDULE_REQUESTED"].includes(
            b.status,
          )
        ) {
          await this.bookings.transition(
            b.id,
            b.status,
            "CANCELLED",
            actor,
            "Customer no-show",
            { cancelledReason: "Customer no-show", cancelledBy: adminId },
          );
          await this.bookingService.cleanupAfterCancel(
            b,
            s.lateCancelFeeCents,
            "Customer no-show",
            adminId,
          );
        }
        break;
      }
      case "waive":
        if (
          ["ACCEPTED", "EN_ROUTE", "ARRIVED", "RESCHEDULE_REQUESTED"].includes(
            b.status,
          )
        ) {
          await this.bookings.transition(
            b.id,
            b.status,
            "CANCELLED",
            actor,
            "Cancelled, fee waived",
            { cancelledReason: "Fee waived", cancelledBy: adminId },
          );
          await this.bookingService.cleanupAfterCancel(
            b,
            0,
            "Fee waived",
            adminId,
          );
        }
        break;
      case "no_action":
        if (b.status === "DISPUTED") {
          await this.completeFromDispute(b, actor, "No action");
          await this.settlement.settle(b.id);
        }
        break;
    }

    const resolved = await this.disputes.resolve(id, {
      resolution: input.resolution,
      note: input.note,
      refundCents,
      resolvedBy: adminId,
    });
    await Promise.all(
      [b.customerId, b.proId]
        .filter((x): x is string => Boolean(x))
        .map((u) =>
          this.notifications.notify(
            u,
            "dispute_update",
            { note: input.note },
            { bookingId: b.id, disputeId: id },
          ),
        ),
    );
    await this.audit.record(adminId, "dispute.resolve", "dispute", id, {
      resolution: input.resolution,
      refundCents,
    });
    return this.present(resolved, await this.bookings.findById(b.id));
  }

  private async completeFromDispute(
    b: Booking,
    actor: { id: string; role: string },
    note: string,
  ) {
    if (b.status === "DISPUTED")
      await this.bookings.transition(
        b.id,
        "DISPUTED",
        "COMPLETED",
        actor,
        note,
      );
    else if (b.status === "AWAITING_CONFIRMATION")
      await this.bookings.transition(
        b.id,
        "AWAITING_CONFIRMATION",
        "COMPLETED",
        actor,
        note,
      );
  }

  private async present(d: Dispute, b: Booking | null): Promise<DisputeDTO> {
    const people = await this.profiles.findByIds(
      [b?.customerId, b?.proId].filter((x): x is string => Boolean(x)),
    );
    const name = (id?: string | null) =>
      people.find((p) => p.id === id)?.fullName ?? null;
    return {
      id: d.id,
      type: d.type,
      status: d.status,
      bookingId: d.bookingId,
      bookingCode: b?.code ?? "",
      openedBy: d.openedBy,
      reason: d.reason,
      details: d.details,
      customerName: name(b?.customerId),
      proName: name(b?.proId),
      holdCents:
        d.type === "dispute" && d.status === "open"
          ? (b?.proEarningsCents ?? 0)
          : 0,
      resolution: d.resolution,
      resolutionNote: d.resolutionNote,
      createdAt: d.createdAt,
    };
  }
}
