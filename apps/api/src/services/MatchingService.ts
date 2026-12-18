import type {
  IBookingRepository,
  ICatalogRepository,
  IOfferRepository,
  IProfileRepository,
  IProRepository,
} from "../repositories/interfaces";
import { addSeconds, type Clock } from "../core/clock";
import type { EventBus } from "../core/events";
import type { Logger } from "../core/logger";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
} from "../core/errors";
import type { Booking, Offer } from "../domain/records";
import type { NotificationService } from "./NotificationService";
import type { SettingsService } from "./SettingsService";
import type { DueService } from "./DueService";

/**
 * Sends a booking to one pro at a time (P3, 60-second window). On decline or timeout it moves to the next best pro;
 * after `maxOffersPerBooking` tries or no candidates the booking EXPIREs (I16) and the payment is refunded via events.
 */
export class MatchingService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly offers: IOfferRepository,
    private readonly pros: IProRepository,
    private readonly catalog: ICatalogRepository,
    private readonly profiles: IProfileRepository,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly events: EventBus,
    private readonly clock: Clock,
    private readonly log: Logger,
    private readonly due?: DueService,
  ) {}

  /** Called once payment succeeds (or for cash) to move REQUESTED → MATCHING. */
  async start(bookingId: string): Promise<void> {
    const b = await this.bookings.transition(
      bookingId,
      "REQUESTED",
      "MATCHING",
      { id: null, role: "system" },
      "Payment received",
    );
    if (b) await this.dispatchNext(b.id);
  }

  async dispatchNext(bookingId: string): Promise<Offer | null> {
    const booking = await this.bookings.findById(bookingId);
    if (!booking || booking.status !== "MATCHING") return null;
    const s = await this.settings.get();
    const previous = await this.offers.listByBooking(bookingId);
    if (previous.some((o) => o.status === "pending")) return null;
    if (booking.offersSent >= s.maxOffersPerBooking)
      return this.expire(booking, "No pro accepted in time");

    let candidate: { proId: string; distanceKm: number | null } | null = null;
    const tried = previous.map((o) => o.proId);
    // Pros whose cash due is over the limit or overdue get online jobs only.
    const cash = booking.paymentMethod === "cash" && !!this.due;
    const canTake = async (proId: string) =>
      !cash || !(await this.due!.isCashPaused(proId));
    if (
      booking.requestedProId &&
      !tried.includes(booking.requestedProId) &&
      (await canTake(booking.requestedProId))
    ) {
      candidate = { proId: booking.requestedProId, distanceKm: null };
    } else {
      const found = await this.pros.findCandidates({
        serviceId: booking.serviceId,
        lat: booking.lat,
        lng: booking.lng,
        radiusKm: s.matchingRadiusKm,
        exclude: booking.requestedProId ? [...tried, booking.requestedProId] : tried,
        limit: cash ? 10 : 1,
      });
      for (const f of found) {
        if (await canTake(f.proId)) {
          candidate = { proId: f.proId, distanceKm: f.distanceKm };
          break;
        }
      }
    }
    if (!candidate) return this.expire(booking, "No pros available nearby");

    const offer = await this.offers.create({
      bookingId,
      proId: candidate.proId,
      distanceKm: candidate.distanceKm,
      expiresAt: addSeconds(
        this.clock.now(),
        s.acceptWindowSeconds,
      ).toISOString(),
    });
    await this.bookings.update(bookingId, {
      offersSent: booking.offersSent + 1,
    });
    await this.pros.incrementStats(candidate.proId, { offersReceived: 1 });
    const service = await this.catalog.findService(booking.serviceId);
    await this.notifications.notify(
      candidate.proId,
      "job_request",
      {
        service: service?.name,
        distance:
          candidate.distanceKm !== null ? `${candidate.distanceKm} km` : null,
        earnings: booking.proEarningsCents,
      },
      { offerId: offer.id, bookingId },
    );
    return offer;
  }

  async accept(proId: string, offerId: string): Promise<Booking> {
    const offer = assertFound(
      await this.offers.findById(offerId),
      "Job request",
    );
    if (offer.proId !== proId)
      throw new ForbiddenError("This request was sent to another pro.");
    if (
      offer.status !== "pending" ||
      new Date(offer.expiresAt) <= this.clock.now()
    )
      throw new BusinessRuleError("offer_expired", "This request has expired.");
    if (!(await this.offers.setStatus(offer.id, "pending", "accepted")))
      throw new ConflictError("This request was already answered.");
    const booking = await this.bookings.transition(
      offer.bookingId,
      "MATCHING",
      "ACCEPTED",
      { id: proId, role: "pro" },
      null,
      { proId },
    );
    if (!booking)
      throw new ConflictError("This booking is no longer available.");
    await this.pros.incrementStats(proId, { offersAccepted: 1 });
    const [pro, service] = await Promise.all([
      this.profiles.findById(proId),
      this.catalog.findService(booking.serviceId),
    ]);
    await this.notifications.notify(
      booking.customerId,
      "booking_confirmed",
      { proName: pro?.fullName ?? "Your pro", service: service?.name },
      { bookingId: booking.id },
    );
    return booking;
  }

  async decline(proId: string, offerId: string): Promise<void> {
    const offer = assertFound(
      await this.offers.findById(offerId),
      "Job request",
    );
    if (offer.proId !== proId)
      throw new ForbiddenError("This request was sent to another pro.");
    if (await this.offers.setStatus(offer.id, "pending", "declined"))
      await this.dispatchNext(offer.bookingId);
  }

  /** Background job: expire overdue offers and move each booking on. */
  async expireDue(): Promise<number> {
    const due = await this.offers.listExpired(this.clock.now());
    for (const o of due) {
      try {
        if (await this.offers.setStatus(o.id, "pending", "expired"))
          await this.dispatchNext(o.bookingId);
      } catch (err) {
        this.log.error({ err, offerId: o.id }, "offer expiry failed");
      }
    }
    return due.length;
  }

  /** Admin reassign (W3b) or pro cancellation: back to MATCHING, skipping the previous pro. */
  async rematch(
    bookingId: string,
    actor: { id: string; role: "admin" | "system" },
    note: string,
  ): Promise<Booking> {
    const booking = assertFound(
      await this.bookings.findById(bookingId),
      "Booking",
    );
    if (
      !["ACCEPTED", "EN_ROUTE", "RESCHEDULE_REQUESTED"].includes(booking.status)
    )
      throw new BusinessRuleError(
        "cannot_reassign",
        "Only bookings that haven’t started can be reassigned.",
      );
    const updated = await this.bookings.transition(
      bookingId,
      booking.status,
      "MATCHING",
      actor,
      note,
      { clearPro: true },
    );
    if (!updated)
      throw new ConflictError("The booking changed. Refresh and try again.");
    // A time change aimed at the old pro is moot once the job moves on; the original time stands.
    if (booking.status === "RESCHEDULE_REQUESTED") {
      const r = await this.bookings.findPendingReschedule(bookingId);
      if (r) await this.bookings.decideReschedule(r.id, "declined");
    }
    if (booking.proId)
      await this.notifications.notify(
        booking.proId,
        "job_removed",
        { code: booking.code },
        { bookingId },
      );
    await this.bookings.update(bookingId, { offersSent: 0 });
    await this.dispatchNext(bookingId);
    return (await this.bookings.findById(bookingId)) ?? updated;
  }

  private async expire(booking: Booking, note: string): Promise<null> {
    const done = await this.bookings.transition(
      booking.id,
      "MATCHING",
      "EXPIRED",
      { id: null, role: "system" },
      note,
    );
    if (done) {
      const service = await this.catalog.findService(booking.serviceId);
      await this.events.emit("booking.expired", { bookingId: booking.id });
      await this.notifications.notify(
        booking.customerId,
        "booking_no_pro",
        { service: service?.name },
        { bookingId: booking.id },
      );
    }
    return null;
  }
}
