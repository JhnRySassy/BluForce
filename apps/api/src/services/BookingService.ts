import { ChatRedactor } from "./ChatRedactor";
import {
  type BookingDTO,
  bookingStateMachine,
  type CreateBookingInput,
  type MessageDTO,
  type PriceDTO,
  PricingCalculator,
  type QuoteInput,
  type BookingStatus,
} from "@bluforce/shared";
import type {
  IAddressRepository,
  IBookingRepository,
  IMessageRepository,
  IOfferRepository,
  IProfileRepository,
  IPromoRepository,
  IProRepository,
} from "../repositories/interfaces";
import { addMinutes, type Clock } from "../core/clock";
import type { EventBus } from "../core/events";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
} from "../core/errors";
import type { Booking } from "../domain/records";
import type { BookingPresenter } from "./BookingPresenter";
import type { CatalogService } from "./CatalogService";
import type { NotificationService } from "./NotificationService";
import type { PaymentService } from "./PaymentService";
import type { PricingService } from "./PricingService";
import type { SettingsService } from "./SettingsService";
import type { StorageService } from "../providers/storage/StorageService";
import type { CallBridge, CallTarget } from "../providers/calls/CallBridge";

/** Customer-side booking lifecycle: quote → book (G1–G4) → track (H) → confirm (H4) / cancel (I9) / reschedule. */
/** Chat messages that carry a photo start with this (the app uses the same text). */
const PHOTO_PREFIX = "[photo] ";

export class BookingService {
  private readonly redactor = new ChatRedactor();
  private readonly calculator = new PricingCalculator();
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly offers: IOfferRepository,
    private readonly addresses: IAddressRepository,
    private readonly pros: IProRepository,
    private readonly profiles: IProfileRepository,
    private readonly promos: IPromoRepository,
    private readonly messages: IMessageRepository,
    private readonly catalog: CatalogService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly presenter: BookingPresenter,
    private readonly storage: StorageService,
    private readonly events: EventBus,
    private readonly clock: Clock,
    private readonly calls?: CallBridge,
  ) {}

  /** H6 / P4e: who to dial so customer and pro can talk without sharing numbers. */
  async call(userId: string, id: string): Promise<CallTarget> {
    const b = await this.party(userId, id);
    const otherId = userId === b.customerId ? b.proId : b.customerId;
    if (!otherId || !this.calls)
      throw new BusinessRuleError(
        "call_unavailable",
        "Calling opens once a pro accepts the job.",
      );
    const other = await this.profiles.findById(otherId);
    return this.calls.connect(userId, {
      id: otherId,
      phone: other?.phone ?? null,
    });
  }

  /** Signed link for a photo shared in this booking's chat or job (only files uploaded by its customer or pro). */
  async photoUrl(
    userId: string,
    id: string,
    path: string,
  ): Promise<{ url: string | null }> {
    const b = await this.party(userId, id);
    const owner = path.split("/")[0];
    if (path.includes("..") || (owner !== b.customerId && owner !== b.proId))
      throw new ForbiddenError("That photo isn’t part of this booking.");
    // Only photos that belong to THIS booking: its request, before/after photos, extra-work photos,
    // or a photo sent in its chat. Not every file the other person ever uploaded.
    const known = new Set<string>([
      ...(b.photoPaths ?? []),
      ...(b.beforePhotoPaths ?? []),
      ...(b.afterPhotoPaths ?? []),
    ]);
    if (!known.has(path)) {
      const inChat = (await this.messages.list(id, 500)).some(
        (m) => m.body === `${PHOTO_PREFIX}${path}` && this.storage.ownsPath(m.senderId, path),
      );
      const inExtra = (await this.bookings.listExtraWork(id)).some((e) => e.photoPath === path);
      if (!inChat && !inExtra)
        throw new ForbiddenError("That photo isn’t part of this booking.");
    }
    return { url: await this.storage.createViewUrl("job-photos", path) };
  }

  async quote(customerId: string, input: QuoteInput): Promise<PriceDTO> {
    return (await this.pricing.quote(customerId, input)).breakdown;
  }

  async create(
    customerId: string,
    input: CreateBookingInput,
  ): Promise<{ booking: BookingDTO; checkoutUrl: string | null }> {
    const address = assertFound(
      await this.addresses.findById(input.addressId),
      "Address",
    );
    if (address.userId !== customerId)
      throw new ForbiddenError("That address belongs to someone else.");
    if (!(await this.catalog.coverageAt(address.lat, address.lng)))
      throw new BusinessRuleError(
        "outside_service_area",
        "We don’t serve this address yet.",
      );
    if (
      input.scheduledAt &&
      new Date(input.scheduledAt) < addMinutes(this.clock.now(), 30)
    )
      throw new BusinessRuleError(
        "schedule_too_soon",
        "Pick a time at least 30 minutes from now, or book for now.",
      );
    if (input.photoPaths.some((p) => !this.storage.ownsPath(customerId, p)))
      throw new ForbiddenError("Invalid photo upload.");
    if (input.proId) {
      const pro = await this.pros.findProfile(input.proId);
      if (
        !pro ||
        pro.verificationStatus !== "approved" ||
        (pro.suspendedUntil && new Date(pro.suspendedUntil) > this.clock.now())
      )
        throw new BusinessRuleError(
          "pro_unavailable",
          "This pro isn’t taking bookings right now.",
        );
    }
    const quote = await this.pricing.quote(customerId, input);
    const q = quote.breakdown;
    const booking = await this.bookings.create({
      customerId,
      proId: null,
      requestedProId: input.proId ?? null,
      serviceId: quote.service.id,
      quantity: input.quantity,
      address: {
        label: address.label,
        line1: address.line1,
        city: address.city,
        lat: address.lat,
        lng: address.lng,
        notes: address.notes,
      },
      lat: address.lat,
      lng: address.lng,
      description: input.description,
      photoPaths: input.photoPaths,
      scheduledAt: input.scheduledAt ?? null,
      unitPriceCents: quote.unitPriceCents,
      jobPriceCents: q.jobPriceCents,
      serviceFeeCents: q.serviceFeeCents,
      discountCents: q.discountCents,
      creditsAppliedCents: q.creditsAppliedCents,
      totalCents: q.totalCents,
      platformFeeCents: q.platformFeeCents,
      proEarningsCents: q.proEarningsCents,
      promoId: quote.promo?.id ?? null,
      paymentMethod: input.paymentMethod,
      variant: input.variant ?? null,
    });
    // Spend the credits and record the promo. Both are checked inside the database, so two bookings
    // placed at the same moment can't use the same credit or go past a promo's limits.
    let creditsSpent = 0;
    let creditsOk = true;
    for (const c of quote.creditsToUse) {
      if (!(await this.promos.consumeCredit(c.credit.id, customerId, c.cents))) {
        creditsOk = false;
        break;
      }
      creditsSpent += c.cents;
    }
    const promoOk =
      !creditsOk ||
      !quote.promo ||
      q.discountCents <= 0 ||
      (await this.promos.redeem({
        promoId: quote.promo.id,
        userId: customerId,
        bookingId: booking.id,
        discountCents: q.discountCents,
      }));
    if (!creditsOk || !promoOk) {
      // Undo this booking and give back only the credit that was really spent.
      const reason = creditsOk
        ? "That promo has been fully used."
        : "Your credits were already used.";
      const spent = { ...booking, creditsAppliedCents: creditsSpent };
      await this.bookings.transition(
        booking.id,
        booking.status,
        "CANCELLED",
        { id: customerId, role: "customer" },
        reason,
        { cancelledReason: reason, cancelledBy: customerId },
      );
      await this.cleanupAfterCancel(spent, 0, reason, customerId);
      throw new BusinessRuleError(
        creditsOk ? "promo_invalid" : "credits_unavailable",
        `${reason} Please review your total and try again.`,
      );
    }
    const payment = await this.payments.charge(
      booking,
      "booking",
      q.totalCents,
    );
    const fresh = assertFound(
      await this.bookings.findById(booking.id),
      "Booking",
    );
    return {
      booking: await this.presenter.present(fresh, "customer"),
      checkoutUrl: payment.checkoutUrl,
    };
  }

  async list(
    customerId: string,
    scope: "active" | "past" | "all",
    page: number,
    pageSize: number,
  ) {
    const statuses: BookingStatus[] | undefined =
      scope === "active"
        ? [
            "REQUESTED",
            "MATCHING",
            "ACCEPTED",
            "RESCHEDULE_REQUESTED",
            "EN_ROUTE",
            "ARRIVED",
            "IN_PROGRESS",
            "EXTRA_WORK_PENDING",
            "AWAITING_CONFIRMATION",
            "DISPUTED",
          ]
        : scope === "past"
          ? ["COMPLETED", "PAID", "CANCELLED", "EXPIRED"]
          : undefined;
    const res = await this.bookings.list({
      customerId,
      statuses,
      page,
      pageSize,
    });
    return {
      items: await Promise.all(
        res.items.map((b) => this.presenter.present(b, "customer")),
      ),
      total: res.total,
      page,
      pageSize,
    };
  }

  async get(customerId: string, id: string): Promise<BookingDTO> {
    return this.presenter.present(
      await this.owned(customerId, id),
      "customer",
      true,
    );
  }

  /** I9 · Cancel booking: shows the fee before the customer confirms. */
  async cancelPreview(
    customerId: string,
    id: string,
  ): Promise<{
    feeCents: number;
    canCancel: boolean;
    windowMinutes: number;
    lateFeeCents: number;
  }> {
    const b = await this.owned(customerId, id);
    const s = await this.settings.get();
    const startsAt = b.scheduledAt ? new Date(b.scheduledAt) : null;
    const late =
      b.proId !== null &&
      (!startsAt ||
        startsAt <= addMinutes(this.clock.now(), s.lateCancelWindowMinutes));
    return {
      feeCents: late ? Math.min(s.lateCancelFeeCents, b.totalCents) : 0,
      canCancel: bookingStateMachine.customerCanCancel(b.status),
      windowMinutes: s.lateCancelWindowMinutes,
      lateFeeCents: s.lateCancelFeeCents,
    };
  }

  async cancel(
    customerId: string,
    id: string,
    reason: string,
  ): Promise<BookingDTO> {
    const b = await this.owned(customerId, id);
    if (!bookingStateMachine.customerCanCancel(b.status))
      throw new BusinessRuleError(
        "cannot_cancel",
        "This booking can’t be cancelled anymore. Report a problem instead.",
      );
    const s = await this.settings.get();
    const startsAt = b.scheduledAt ? new Date(b.scheduledAt) : null;
    const late =
      b.proId !== null &&
      (!startsAt ||
        startsAt <= addMinutes(this.clock.now(), s.lateCancelWindowMinutes));
    const fee = late ? Math.min(s.lateCancelFeeCents, b.totalCents) : 0;
    const updated = await this.bookings.transition(
      b.id,
      b.status,
      "CANCELLED",
      { id: customerId, role: "customer" },
      reason,
      { cancelledReason: reason, cancelledBy: customerId },
    );
    if (!updated)
      throw new ConflictError("The booking changed. Refresh and try again.");
    const refunded = await this.cleanupAfterCancel(b, fee, reason, customerId);
    await this.events.emit("booking.cancelled", {
      bookingId: b.id,
      refundCents: refunded,
      actorId: customerId,
    });
    return this.presenter.present(updated, "customer");
  }

  /** Shared by customer, pro and admin cancellations: offers, promo, credits, refund, notify. */
  async cleanupAfterCancel(
    b: Booking,
    feeCents: number,
    reason: string,
    actorId: string | null,
  ): Promise<number> {
    await this.offers.cancelPendingForBooking(b.id);
    await this.promos.releaseRedemption(b.id);
    if (b.creditsAppliedCents > 0)
      await this.promos.addCredit({
        userId: b.customerId,
        amountCents: b.creditsAppliedCents,
        reason: `Credits returned · ${b.code}`,
        createdBy: actorId,
        expiresAt: null,
      });
    const paid = await this.payments.paidTotal(b.id);
    const refunded = await this.payments.refund(
      b.id,
      Math.max(0, paid - feeCents),
      reason,
      actorId,
    );
    await this.payments.voidPending(b.id);
    await this.notifications.notify(
      b.customerId,
      "booking_cancelled",
      { code: b.code, refund: refunded },
      { bookingId: b.id },
    );
    if (b.proId)
      await this.notifications.notify(
        b.proId,
        "job_removed",
        { code: b.code },
        { bookingId: b.id },
      );
    return refunded;
  }

  async requestReschedule(
    customerId: string,
    id: string,
    proposedAt: string,
  ): Promise<BookingDTO> {
    const b = await this.owned(customerId, id);
    if (new Date(proposedAt) < addMinutes(this.clock.now(), 60))
      throw new BusinessRuleError(
        "schedule_too_soon",
        "Pick a time at least an hour from now.",
      );
    const updated = await this.bookings.transition(
      b.id,
      "ACCEPTED",
      "RESCHEDULE_REQUESTED",
      { id: customerId, role: "customer" },
      `Proposed ${proposedAt}`,
    );
    if (!updated)
      throw new BusinessRuleError(
        "cannot_reschedule",
        "Only confirmed bookings that haven’t started can be moved.",
      );
    await this.bookings.addReschedule({
      bookingId: b.id,
      requestedBy: customerId,
      proposedAt,
      previousAt: b.scheduledAt,
    });
    if (b.proId)
      await this.notifications.notify(
        b.proId,
        "reschedule_requested",
        {
          code: b.code,
          when: new Date(proposedAt).toLocaleString("en-PH", {
            timeZone: "Asia/Manila",
          }),
        },
        { bookingId: b.id },
      );
    return this.presenter.present(updated, "customer");
  }

  async decideExtraWork(
    customerId: string,
    id: string,
    requestId: string,
    approve: boolean,
  ): Promise<{ booking: BookingDTO; checkoutUrl: string | null }> {
    const b = await this.owned(customerId, id);
    if (b.status !== "EXTRA_WORK_PENDING")
      throw new BusinessRuleError(
        "no_extra_work",
        "There’s no extra work waiting for approval.",
      );
    const req = (await this.bookings.listExtraWork(b.id)).find(
      (e) => e.id === requestId && e.status === "pending",
    );
    if (!req)
      throw new BusinessRuleError(
        "no_extra_work",
        "That request was already decided.",
      );
    await this.bookings.decideExtraWork(
      req.id,
      approve ? "approved" : "declined",
    );
    let checkoutUrl: string | null = null;
    if (approve) {
      const s = await this.settings.get();
      const split = this.calculator.splitExtraWork(
        req.amountCents,
        s.platformFeeBps,
      );
      const updatedPrice = await this.bookings.update(b.id, {
        jobPriceCents: b.jobPriceCents + req.amountCents,
        totalCents: b.totalCents + req.amountCents,
        platformFeeCents: b.platformFeeCents + split.platformFeeCents,
        proEarningsCents: b.proEarningsCents + split.proEarningsCents,
      });
      checkoutUrl = (
        await this.payments.charge(updatedPrice, "extra_work", req.amountCents)
      ).checkoutUrl;
    }
    const updated = await this.bookings.transition(
      b.id,
      "EXTRA_WORK_PENDING",
      "IN_PROGRESS",
      { id: customerId, role: "customer" },
      approve ? "Extra work approved" : "Extra work declined",
    );
    if (!updated)
      throw new ConflictError("The booking changed. Refresh and try again.");
    if (b.proId)
      await this.notifications.notify(
        b.proId,
        "extra_work_decided",
        { approved: approve ? 1 : 0, description: req.description },
        { bookingId: b.id },
      );
    return {
      booking: await this.presenter.present(updated, "customer"),
      checkoutUrl,
    };
  }

  async confirmCompletion(customerId: string, id: string): Promise<BookingDTO> {
    const b = await this.owned(customerId, id);
    const updated = await this.bookings.transition(
      b.id,
      "AWAITING_CONFIRMATION",
      "COMPLETED",
      { id: customerId, role: "customer" },
      "Confirmed by customer",
    );
    if (!updated)
      throw new BusinessRuleError(
        "cannot_confirm",
        "This job isn’t waiting for your confirmation.",
      );
    await this.events.emit("booking.completed", { bookingId: b.id });
    return this.presenter.present(
      (await this.bookings.findById(b.id)) ?? updated,
      "customer",
    );
  }

  async listMessages(userId: string, id: string): Promise<MessageDTO[]> {
    await this.party(userId, id);
    return (await this.messages.list(id, 500)).map((m) => ({
      id: m.id,
      bookingId: m.bookingId,
      senderId: m.senderId,
      body: m.body,
      createdAt: m.createdAt,
    }));
  }

  async sendMessage(
    userId: string,
    id: string,
    body: string,
  ): Promise<MessageDTO> {
    const b = await this.party(userId, id);
    if (["CANCELLED", "EXPIRED"].includes(b.status) || !b.proId)
      throw new BusinessRuleError(
        "chat_closed",
        "Chat opens once a pro accepts the job.",
      );
    if (
      body.startsWith(PHOTO_PREFIX) &&
      !this.storage.ownsPath(userId, body.slice(PHOTO_PREFIX.length).trim())
    )
      throw new ForbiddenError("Invalid photo.");
    const { text } = this.redactor.redact(body);
    const m = await this.messages.create({
      bookingId: id,
      senderId: userId,
      body: text,
    });
    const sender = await this.profiles.findById(userId);
    const other = userId === b.customerId ? b.proId : b.customerId;
    await this.notifications.notify(
      other,
      "new_message",
      { senderName: sender?.fullName ?? "BLUFORCE", body: text },
      { bookingId: id },
    );
    return {
      id: m.id,
      bookingId: m.bookingId,
      senderId: m.senderId,
      body: m.body,
      createdAt: m.createdAt,
    };
  }

  /** Background job: complete jobs the customer never confirmed. */
  async autoConfirmOverdue(): Promise<number> {
    const s = await this.settings.get();
    const due = await this.bookings.listAwaitingConfirmationBefore(
      new Date(this.clock.now().getTime() - s.autoConfirmHours * 3_600_000),
    );
    for (const b of due) {
      const done = await this.bookings.transition(
        b.id,
        "AWAITING_CONFIRMATION",
        "COMPLETED",
        { id: null, role: "system" },
        "Auto-confirmed",
      );
      if (done)
        await this.events.emit("booking.completed", { bookingId: b.id });
    }
    return due.length;
  }

  private async owned(customerId: string, id: string): Promise<Booking> {
    const b = assertFound(await this.bookings.findById(id), "Booking");
    if (b.customerId !== customerId)
      throw new ForbiddenError("That booking belongs to someone else.");
    return b;
  }
  private async party(userId: string, id: string): Promise<Booking> {
    const b = assertFound(await this.bookings.findById(id), "Booking");
    if (b.customerId !== userId && b.proId !== userId)
      throw new ForbiddenError("You’re not part of this booking.");
    return b;
  }
}
