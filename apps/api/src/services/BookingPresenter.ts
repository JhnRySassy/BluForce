import type { BookingDTO } from "@bluforce/shared";
import type { IBookingRepository, ICatalogRepository, IPaymentRepository, IProfileRepository, IProRepository } from "../repositories/interfaces";
import type { Booking } from "../domain/records";

/** Builds BookingDTOs for a given viewer. Keeps response shaping out of business services (SRP). */
export class BookingPresenter {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly catalog: ICatalogRepository,
    private readonly profiles: IProfileRepository,
    private readonly pros: IProRepository,
    private readonly payments: IPaymentRepository,
  ) {}

  async present(b: Booking, viewer: "customer" | "pro" | "admin"): Promise<BookingDTO> {
    const [service, customer, pro, proProfile, events, extra, reschedule, payments] = await Promise.all([
      this.catalog.findService(b.serviceId), this.profiles.findById(b.customerId), b.proId ? this.profiles.findById(b.proId) : null,
      b.proId ? this.pros.findProfile(b.proId) : null, this.bookings.listEvents(b.id), this.bookings.listExtraWork(b.id),
      this.bookings.findPendingReschedule(b.id), this.payments.listByBooking(b.id),
    ]);
    const main = payments.find((p) => p.purpose === "booking");
    return {
      id: b.id, code: b.code, status: b.status,
      service: { id: b.serviceId, name: service?.name ?? "Service" },
      customer: { id: b.customerId, fullName: viewer === "pro" ? shortName(customer?.fullName ?? null) : customer?.fullName ?? null, avatarUrl: customer?.avatarUrl ?? null },
      pro: b.proId ? { id: b.proId, fullName: pro?.fullName ?? null, avatarUrl: pro?.avatarUrl ?? null, ratingAvg: proProfile?.ratingAvg ?? null } : null,
      address: { label: b.address.label, line1: b.address.line1, city: b.address.city, lat: b.lat, lng: b.lng },
      description: b.description, quantity: b.quantity, scheduledAt: b.scheduledAt, createdAt: b.createdAt,
      price: {
        jobPriceCents: b.jobPriceCents, serviceFeeCents: viewer === "pro" ? 0 : b.serviceFeeCents, discountCents: viewer === "pro" ? 0 : b.discountCents,
        creditsAppliedCents: viewer === "pro" ? 0 : b.creditsAppliedCents, totalCents: viewer === "pro" ? b.jobPriceCents : b.totalCents,
        platformFeeCents: viewer === "customer" ? 0 : b.platformFeeCents, proEarningsCents: viewer === "customer" ? 0 : b.proEarningsCents,
      },
      paymentMethod: b.paymentMethod, paymentStatus: main?.status ?? null,
      ...(viewer !== "pro" ? { startCode: b.startCode } : {}),
      extraWork: extra.map((e) => ({ id: e.id, description: e.description, amountCents: e.amountCents, status: e.status })),
      reschedule: reschedule ? { proposedAt: reschedule.proposedAt, status: reschedule.status } : null,
      events: events.map((e) => ({ toStatus: e.toStatus, at: e.createdAt, note: viewer === "admin" ? e.note : null })),
    };
  }
}
const shortName = (n: string | null) => { if (!n) return null; const [f, l] = n.split(/\s+/); return l ? `${f} ${l[0]}.` : f ?? null; };
