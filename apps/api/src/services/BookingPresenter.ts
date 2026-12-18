import type { BookingDTO } from "@bluforce/shared";
import type {
  IBookingRepository,
  ICatalogRepository,
  IPaymentRepository,
  IProfileRepository,
  IProRepository,
  IReviewRepository,
} from "../repositories/interfaces";
import type { StorageService } from "../providers/storage/StorageService";
import type { Booking } from "../domain/records";
import { distanceKm } from "../core/geo";

/** Builds BookingDTOs for a given viewer. Keeps response shaping out of business services (SRP). */
export class BookingPresenter {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly catalog: ICatalogRepository,
    private readonly profiles: IProfileRepository,
    private readonly pros: IProRepository,
    private readonly payments: IPaymentRepository,
    private readonly reviews?: IReviewRepository,
    private readonly storage?: StorageService,
  ) {}

  /** `detail` adds signed photo links, the viewer's rating status and the customer's rating (single-booking screens only). */
  async present(
    b: Booking,
    viewer: "customer" | "pro" | "admin",
    detail = false,
  ): Promise<BookingDTO> {
    const [
      service,
      customer,
      pro,
      proProfile,
      events,
      extra,
      reschedule,
      payments,
    ] = await Promise.all([
      this.catalog.findService(b.serviceId),
      this.profiles.findById(b.customerId),
      b.proId ? this.profiles.findById(b.proId) : null,
      b.proId ? this.pros.findProfile(b.proId) : null,
      this.bookings.listEvents(b.id),
      this.bookings.listExtraWork(b.id),
      this.bookings.findPendingReschedule(b.id),
      this.payments.listByBooking(b.id),
    ]);
    const main = payments.find((p) => p.purpose === "booking");
    const extras = detail ? await this.details(b, viewer) : {};
    const rates = b.proId && detail ? await this.pros.listRates(b.proId) : [];
    const specialty = rates.length
      ? ((await this.catalog.findService(rates[0]!.serviceId))?.name ?? null)
      : null;
    return {
      ...extras,
      variant: b.variant ?? null,
      checklist: b.checklist ?? [],
      proSpecialty: specialty,
      id: b.id,
      code: b.code,
      status: b.status,
      service: {
        id: b.serviceId,
        name: service?.name ?? "Service",
        checklist: service?.checklist ?? [],
      },
      customer: {
        id: b.customerId,
        fullName:
          viewer === "pro"
            ? shortName(customer?.fullName ?? null)
            : (customer?.fullName ?? null),
        avatarUrl: customer?.avatarUrl ?? null,
      },
      pro: b.proId
        ? {
            id: b.proId,
            fullName: pro?.fullName ?? null,
            avatarUrl: pro?.avatarUrl ?? null,
            ratingAvg: proProfile?.ratingAvg ?? null,
          }
        : null,
      address: {
        label: b.address.label,
        line1: b.address.line1,
        city: b.address.city,
        lat: b.lat,
        lng: b.lng,
      },
      description: b.description,
      quantity: b.quantity,
      scheduledAt: b.scheduledAt,
      createdAt: b.createdAt,
      price: {
        jobPriceCents: b.jobPriceCents,
        serviceFeeCents: viewer === "pro" ? 0 : b.serviceFeeCents,
        discountCents: viewer === "pro" ? 0 : b.discountCents,
        creditsAppliedCents: viewer === "pro" ? 0 : b.creditsAppliedCents,
        totalCents: viewer === "pro" ? b.jobPriceCents : b.totalCents,
        platformFeeCents: viewer === "customer" ? 0 : b.platformFeeCents,
        proEarningsCents: viewer === "customer" ? 0 : b.proEarningsCents,
      },
      paymentMethod: b.paymentMethod,
      paymentStatus: main?.status ?? null,
      ...(viewer !== "pro" ? { startCode: b.startCode } : {}),
      extraWork: await Promise.all(
        extra.map(async (e) => ({
          id: e.id,
          description: e.description,
          amountCents: e.amountCents,
          status: e.status,
          note: e.note ?? null,
          photoUrl:
            detail && e.photoPath && this.storage
              ? await this.storage.createViewUrl("job-photos", e.photoPath)
              : null,
        })),
      ),
      reschedule: reschedule
        ? { proposedAt: reschedule.proposedAt, status: reschedule.status }
        : null,
      events: events.map((e) => ({
        toStatus: e.toStatus,
        at: e.createdAt,
        note: viewer === "admin" ? e.note : null,
      })),
    };
  }

  private async details(
    b: Booking,
    viewer: "customer" | "pro" | "admin",
  ): Promise<Partial<BookingDTO>> {
    const sign = (paths: string[] | undefined) =>
      this.storage
        ? this.storage.viewUrls("job-photos", paths ?? [])
        : Promise.resolve([]);
    const [job, before, after, mine, customerAgg] = await Promise.all([
      sign(b.photoPaths),
      sign(b.beforePhotoPaths),
      sign(b.afterPhotoPaths),
      this.reviews && viewer !== "admin"
        ? this.reviews.findByBooking(
            b.id,
            viewer === "customer" ? "customer_to_pro" : "pro_to_customer",
          )
        : null,
      this.reviews && viewer === "pro"
        ? this.customerRating(b.customerId)
        : null,
    ]);
    let tracking: BookingDTO["tracking"] = null;
    if (
      viewer === "customer" &&
      b.proId &&
      ["ACCEPTED", "EN_ROUTE"].includes(b.status)
    ) {
      const pro = await this.pros.findProfile(b.proId);
      if (pro?.lastLat != null && pro.lastLng != null) {
        const d = distanceKm(
          { lat: pro.lastLat, lng: pro.lastLng },
          { lat: b.lat, lng: b.lng },
        );
        // City traffic: ~20 km/h door to door, never less than 3 minutes.
        tracking = {
          distanceKm: Math.round(d * 10) / 10,
          etaMinutes: Math.max(3, Math.round((d / 20) * 60)),
          updatedAt: null,
        };
      }
    }
    return {
      photos: { job, before, after },
      rated: Boolean(mine),
      customerRating: customerAgg,
      tracking,
    };
  }
  private async customerRating(customerId: string): Promise<number | null> {
    if (!this.reviews) return null;
    const list = await this.reviews.listForSubject(customerId, {
      page: 1,
      pageSize: 100,
    });
    const own = list.items.filter((r) => r.direction === "pro_to_customer");
    return own.length
      ? Math.round((own.reduce((s, r) => s + r.rating, 0) / own.length) * 10) /
          10
      : null;
  }
}
const shortName = (n: string | null) => {
  if (!n) return null;
  const [f, l] = n.split(/\s+/);
  return l ? `${f} ${l[0]}.` : (f ?? null);
};
