import type { BookingDTO, OfferDTO, BookingStatus } from "@bluforce/shared";
import type {
  IBookingRepository,
  ICatalogRepository,
  IOfferRepository,
  IProfileRepository,
} from "../repositories/interfaces";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
} from "../core/errors";
import type { Booking } from "../domain/records";
import type { BookingPresenter } from "./BookingPresenter";
import type { MatchingService } from "./MatchingService";
import type { NotificationService } from "./NotificationService";
import type { StorageService } from "../providers/storage/StorageService";

/** Pro-side job lifecycle: requests (P3), jobs (P4a/P4b), on the way → arrived → start code → extra work → complete (P4–P5). */
export class JobService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly offers: IOfferRepository,
    private readonly catalog: ICatalogRepository,
    private readonly profiles: IProfileRepository,
    private readonly matching: MatchingService,
    private readonly presenter: BookingPresenter,
    private readonly notifications: NotificationService,
    private readonly storage: StorageService,
  ) {}

  async listOffers(proId: string): Promise<OfferDTO[]> {
    const offers = await this.offers.listPendingForPro(proId);
    return Promise.all(
      offers.map(async (o) => {
        const b = assertFound(
          await this.bookings.findById(o.bookingId),
          "Booking",
        );
        const [s, full] = await Promise.all([
          this.catalog.findService(b.serviceId),
          this.presenter.present(b, "pro", true),
        ]);
        return {
          id: o.id,
          bookingId: b.id,
          expiresAt: o.expiresAt,
          booking: {
            code: b.code,
            service: { id: b.serviceId, name: s?.name ?? "Service" },
            address: {
              label: b.address.label,
              line1: b.address.city,
              city: b.address.city,
              lat: b.lat,
              lng: b.lng,
            },
            description: b.description,
            scheduledAt: b.scheduledAt,
            quantity: b.quantity,
            proEarningsCents: b.proEarningsCents,
            distanceKm: o.distanceKm,
            // P3 shows the customer's first name + initial and their rating from other pros; the exact address stays hidden until accepted.
            customerName: full.customer.fullName,
            customerRating: full.customerRating ?? null,
            variant: b.variant ?? null,
          },
        };
      }),
    );
  }
  accept(proId: string, offerId: string) {
    return this.matching
      .accept(proId, offerId)
      .then((b) => this.presenter.present(b, "pro"));
  }
  async decline(proId: string, offerId: string, reason?: string) {
    await this.matching.decline(proId, offerId);
    if (reason) await this.offers.setDeclineReason(offerId, reason);
  }

  async list(
    proId: string,
    scope: "upcoming" | "active" | "past",
    page: number,
    pageSize: number,
  ) {
    const map: Record<typeof scope, BookingStatus[]> = {
      upcoming: ["ACCEPTED", "RESCHEDULE_REQUESTED"],
      active: [
        "EN_ROUTE",
        "ARRIVED",
        "IN_PROGRESS",
        "EXTRA_WORK_PENDING",
        "AWAITING_CONFIRMATION",
      ],
      past: ["COMPLETED", "PAID", "CANCELLED", "DISPUTED"],
    };
    const res = await this.bookings.list({
      proId,
      statuses: map[scope],
      page,
      pageSize,
    });
    return {
      items: await Promise.all(
        res.items.map((b) => this.presenter.present(b, "pro")),
      ),
      total: res.total,
      page,
      pageSize,
    };
  }

  async get(proId: string, id: string): Promise<BookingDTO> {
    return this.presenter.present(await this.assigned(proId, id), "pro", true);
  }

  /** P4c · Arrived: "Before photos" of the unit before work starts. */
  async addBeforePhotos(proId: string, id: string, paths: string[]) {
    if (paths.some((p) => !this.storage.ownsPath(proId, p)))
      throw new ForbiddenError("Invalid photo upload.");
    const b = await this.assigned(proId, id);
    if (!["ARRIVED", "IN_PROGRESS", "EXTRA_WORK_PENDING"].includes(b.status))
      throw new BusinessRuleError(
        "invalid_status",
        "Add before photos once you’ve arrived.",
      );
    await this.bookings.update(id, {
      beforePhotoPaths: [...(b.beforePhotoPaths ?? []), ...paths].slice(0, 12),
    });
    return this.get(proId, id);
  }

  async enRoute(proId: string, id: string) {
    const b = await this.move(proId, id, "ACCEPTED", "EN_ROUTE");
    await this.notifications.notify(
      b.customerId,
      "pro_en_route",
      { proName: await this.proName(proId) },
      { bookingId: id },
    );
    return this.presenter.present(b, "pro");
  }

  async arrive(proId: string, id: string) {
    const b = await this.move(proId, id, "EN_ROUTE", "ARRIVED");
    await this.notifications.notify(
      b.customerId,
      "pro_arrived",
      { proName: await this.proName(proId), startCode: b.startCode },
      { bookingId: id },
    );
    return this.presenter.present(b, "pro");
  }

  /** The customer reads their start code to the pro; this proves the pro is on site (P4c). */
  async start(proId: string, id: string, startCode: string) {
    const current = await this.assigned(proId, id);
    if (current.startCode !== startCode)
      throw new BusinessRuleError(
        "wrong_start_code",
        "That start code doesn’t match. Ask the customer to check the app.",
      );
    return this.presenter.present(
      await this.move(proId, id, "ARRIVED", "IN_PROGRESS"),
      "pro",
    );
  }

  async requestExtraWork(
    proId: string,
    id: string,
    description: string,
    amountCents: number,
    extra: { note?: string; photoPath?: string } = {},
  ) {
    if (extra.photoPath && !this.storage.ownsPath(proId, extra.photoPath))
      throw new ForbiddenError("Invalid photo upload.");
    const b = await this.move(
      proId,
      id,
      "IN_PROGRESS",
      "EXTRA_WORK_PENDING",
      description,
    );
    await this.bookings.addExtraWork({
      bookingId: id,
      description,
      amountCents,
      note: extra.note ?? null,
      photoPath: extra.photoPath ?? null,
    });
    await this.notifications.notify(
      b.customerId,
      "extra_work_requested",
      { description, amount: amountCents },
      { bookingId: id },
    );
    return this.presenter.present(b, "pro");
  }

  async complete(
    proId: string,
    id: string,
    afterPhotoPaths: string[],
    checklist: string[] = [],
  ) {
    if (afterPhotoPaths.some((p) => !this.storage.ownsPath(proId, p)))
      throw new ForbiddenError("Invalid photo upload.");
    const b = await this.move(
      proId,
      id,
      "IN_PROGRESS",
      "AWAITING_CONFIRMATION",
    );
    await this.bookings.update(id, {
      afterPhotoPaths: [...(b.afterPhotoPaths ?? []), ...afterPhotoPaths],
      checklist,
    });
    const s = await this.catalog.findService(b.serviceId);
    await this.notifications.notify(
      b.customerId,
      "job_done_confirm",
      { proName: await this.proName(proId), service: s?.name },
      { bookingId: id },
    );
    return this.presenter.present(b, "pro");
  }

  /** P4h: before arriving, a pro can hand the job back; we re-match the customer straight away. */
  async cancel(proId: string, id: string, reason: string) {
    const b = await this.assigned(proId, id);
    if (!["ACCEPTED", "EN_ROUTE", "RESCHEDULE_REQUESTED"].includes(b.status))
      throw new BusinessRuleError(
        "cannot_cancel",
        "Once you’ve arrived, report an issue instead of cancelling.",
      );
    await this.matching.rematch(
      id,
      { id: proId, role: "system" },
      `Pro cancelled: ${reason}`,
    );
  }

  async decideReschedule(proId: string, id: string, accept: boolean) {
    const b = await this.assigned(proId, id);
    const r = await this.bookings.findPendingReschedule(id);
    if (b.status !== "RESCHEDULE_REQUESTED" || !r)
      throw new BusinessRuleError(
        "no_reschedule",
        "There’s no time change waiting.",
      );
    await this.bookings.decideReschedule(
      r.id,
      accept ? "accepted" : "declined",
    );
    const updated = await this.bookings.transition(
      id,
      "RESCHEDULE_REQUESTED",
      "ACCEPTED",
      { id: proId, role: "pro" },
      accept ? "New time accepted" : "New time declined",
      accept ? { scheduledAt: r.proposedAt } : {},
    );
    if (!updated)
      throw new ConflictError("The booking changed. Refresh and try again.");
    await this.notifications.notify(
      b.customerId,
      "reschedule_decided",
      { accepted: accept ? 1 : 0, code: b.code },
      { bookingId: id },
    );
    return this.presenter.present(updated, "pro");
  }

  private async move(
    proId: string,
    id: string,
    from: BookingStatus,
    to: BookingStatus,
    note: string | null = null,
  ): Promise<Booking> {
    await this.assigned(proId, id);
    const b = await this.bookings.transition(
      id,
      from,
      to,
      { id: proId, role: "pro" },
      note,
    );
    if (!b)
      throw new BusinessRuleError(
        "invalid_status",
        `This job isn’t ${from.toLowerCase().replace(/_/g, " ")} anymore.`,
      );
    return b;
  }
  private async assigned(proId: string, id: string): Promise<Booking> {
    const b = assertFound(await this.bookings.findById(id), "Job");
    if (b.proId !== proId)
      throw new ForbiddenError("This job isn’t assigned to you.");
    return b;
  }
  private async proName(proId: string) {
    return (await this.profiles.findById(proId))?.fullName ?? "Your pro";
  }
}
