import type { PayoutAccountInput } from "@bluforce/shared";
import type { IBookingRepository, ICatalogRepository, ILedgerRepository, IProRepository, IReviewRepository } from "../repositories/interfaces";
import { assertFound, BusinessRuleError } from "../core/errors";
import type { Clock } from "../core/clock";
import type { FieldCipher } from "../core/crypto";
import type { AvailabilitySlot } from "../domain/records";

/** Pro settings (P7b–P7g) and the Pro home dashboard (P2). */
export class ProAccountService {
  constructor(
    private readonly pros: IProRepository,
    private readonly catalog: ICatalogRepository,
    private readonly bookings: IBookingRepository,
    private readonly ledger: ILedgerRepository,
    private readonly reviews: IReviewRepository,
    private readonly cipher: FieldCipher,
    private readonly clock: Clock,
  ) {}

  /** Online/offline switch on Pro home. Only approved, unsuspended pros with a location can go online. */
  async setStatus(proId: string, online: boolean, location?: { lat?: number; lng?: number }) {
    const pro = assertFound(await this.pros.findProfile(proId), "Pro");
    if (online) {
      if (pro.verificationStatus !== "approved") throw new BusinessRuleError("not_verified", "You can go online once you’re verified.");
      if (pro.suspendedUntil && new Date(pro.suspendedUntil) > this.clock.now()) throw new BusinessRuleError("suspended", "Your account is paused. Contact support.");
      if ((location?.lat === undefined || location?.lng === undefined) && pro.lastLat === null) throw new BusinessRuleError("location_required", "Turn on location to go online.");
      if (!(await this.pros.listRates(proId)).length) throw new BusinessRuleError("no_services", "Add at least one service in My rates first.");
    }
    return this.pros.updateProfile(proId, { isOnline: online, ...(location?.lat !== undefined && location?.lng !== undefined ? { lastLat: location.lat, lastLng: location.lng } : {}) });
  }

  async dashboard(proId: string) {
    const pro = assertFound(await this.pros.findProfile(proId), "Pro");
    const start = new Date(this.clock.now()); start.setHours(0, 0, 0, 0);
    const [today, upcoming, balance] = await Promise.all([
      this.ledger.sumSince(proId, start, ["job", "extra_work", "tip"]),
      this.bookings.list({ proId, statuses: ["ACCEPTED", "RESCHEDULE_REQUESTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS", "EXTRA_WORK_PENDING"], page: 1, pageSize: 10 }),
      this.ledger.balance(proId),
    ]);
    return {
      isOnline: pro.isOnline, verificationStatus: pro.verificationStatus, suspendedUntil: pro.suspendedUntil, suspensionReason: pro.suspensionReason,
      todayEarningsCents: today, ratingAvg: pro.ratingAvg, ratingCount: pro.ratingCount, completedJobs: pro.completedJobs,
      acceptanceRate: pro.offersReceived ? Math.round((pro.offersAccepted / pro.offersReceived) * 100) : null,
      availableBalanceCents: balance.availableCents, upcomingCount: upcoming.total,
    };
  }

  async getSettings(proId: string) {
    const [pro, rates, areaIds, slots, payout, services, areas] = await Promise.all([
      this.pros.findProfile(proId), this.pros.listRates(proId), this.pros.listAreaIds(proId), this.pros.listAvailability(proId),
      this.pros.findPayoutAccount(proId), this.catalog.listServices(), this.catalog.listAreas(),
    ]);
    const p = assertFound(pro, "Pro");
    return {
      bio: p.bio, yearsExperience: p.yearsExperience,
      rates: rates.map((r) => ({ serviceId: r.serviceId, serviceName: services.find((s) => s.id === r.serviceId)?.name ?? "", priceCents: r.priceCents })),
      areas: areas.map((a) => ({ id: a.id, name: a.name, selected: areaIds.includes(a.id) })),
      availability: slots,
      payoutAccount: payout ? { type: payout.type, accountName: payout.accountName, bankName: payout.bankName, last4: payout.accountLast4 } : null,
    };
  }

  async updateProfile(proId: string, patch: { bio?: string; yearsExperience?: number }) { return this.pros.updateProfile(proId, patch); }

  async setRates(proId: string, rates: { serviceId: string; priceCents: number }[]) {
    const services = await this.catalog.listServices();
    for (const r of rates) {
      const s = services.find((x) => x.id === r.serviceId);
      if (!s) throw new BusinessRuleError("unknown_service", "One of the services isn’t available.");
      if (s.basePriceCents !== null && r.priceCents < s.basePriceCents) throw new BusinessRuleError("rate_below_minimum", `${s.name} starts at the catalog price; set your rate at or above it.`);
    }
    await this.pros.setRates(proId, rates);
  }

  async setAreas(proId: string, areaIds: string[]) {
    const active = (await this.catalog.listAreas()).map((a) => a.id);
    if (areaIds.some((id) => !active.includes(id))) throw new BusinessRuleError("unknown_area", "One of the areas isn’t served yet.");
    await this.pros.setAreas(proId, areaIds);
  }

  async setAvailability(proId: string, slots: { weekday: number; start: string; end: string }[]) {
    const mapped: AvailabilitySlot[] = slots.map((s) => ({ weekday: s.weekday, startTime: s.start, endTime: s.end }));
    if (mapped.some((s) => s.endTime <= s.startTime)) throw new BusinessRuleError("invalid_hours", "End time must be after start time.");
    await this.pros.setAvailability(proId, mapped);
  }

  /** Account numbers are encrypted at rest and never returned in full. */
  async setPayoutAccount(proId: string, input: PayoutAccountInput) {
    const number = input.type === "gcash" ? input.mobileNumber : input.accountNumber;
    await this.pros.upsertPayoutAccount({
      proId, type: input.type, accountName: input.accountName, bankName: input.type === "bank" ? input.bankName : null,
      accountNumber: this.cipher.encrypt(number), accountLast4: number.slice(-4),
    });
  }

  listReviews(proId: string, page: number, pageSize: number) { return this.reviews.listForSubject(proId, { page, pageSize }); }
}
