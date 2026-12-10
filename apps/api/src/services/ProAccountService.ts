import type {
  PayoutAccountInput,
  ProDashboardDTO,
  ProSettingsDTO,
} from "@bluforce/shared";
import type {
  IBookingRepository,
  ICatalogRepository,
  ILedgerRepository,
  IOfferRepository,
  IProfileRepository,
  IProRepository,
  IReviewRepository,
} from "../repositories/interfaces";
import { distanceKm } from "../core/geo";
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
    private readonly profiles?: IProfileRepository,
    private readonly offers?: IOfferRepository,
  ) {}

  /** Online/offline switch on Pro home. Only approved, unsuspended pros with a location can go online. */
  async setStatus(
    proId: string,
    online: boolean,
    location?: { lat?: number; lng?: number },
  ) {
    const pro = assertFound(await this.pros.findProfile(proId), "Pro");
    if (online) {
      if (pro.verificationStatus !== "approved")
        throw new BusinessRuleError(
          "not_verified",
          "You can go online once you’re verified.",
        );
      if (pro.suspendedUntil && new Date(pro.suspendedUntil) > this.clock.now())
        throw new BusinessRuleError(
          "suspended",
          "Your account is paused. Contact support.",
        );
      if (
        (location?.lat === undefined || location?.lng === undefined) &&
        pro.lastLat === null
      )
        throw new BusinessRuleError(
          "location_required",
          "Turn on location to go online.",
        );
      if (!(await this.pros.listRates(proId)).length)
        throw new BusinessRuleError(
          "no_services",
          "Add at least one service in My rates first.",
        );
    }
    return this.pros.updateProfile(proId, {
      isOnline: online,
      ...(location?.lat !== undefined && location?.lng !== undefined
        ? { lastLat: location.lat, lastLng: location.lng }
        : {}),
    });
  }

  async dashboard(proId: string): Promise<ProDashboardDTO> {
    const pro = assertFound(await this.pros.findProfile(proId), "Pro");
    const start = new Date(this.clock.now());
    start.setHours(0, 0, 0, 0);
    const [today, upcoming, balance, todayEntries, services, pending] =
      await Promise.all([
        this.ledger.sumSince(proId, start, ["job", "extra_work", "tip"]),
        this.bookings.list({
          proId,
          statuses: [
            "ACCEPTED",
            "RESCHEDULE_REQUESTED",
            "EN_ROUTE",
            "ARRIVED",
            "IN_PROGRESS",
            "EXTRA_WORK_PENDING",
          ],
          page: 1,
          pageSize: 10,
        }),
        this.ledger.balance(proId),
        this.ledger.listSince(proId, start),
        this.catalog.listServices({ includeInactive: true }),
        this.offers
          ? this.offers.listPendingForPro(proId)
          : Promise.resolve([]),
      ]);
    const customers = this.profiles
      ? await this.profiles.findByIds([
          ...new Set(upcoming.items.map((b) => b.customerId)),
        ])
      : [];
    const here =
      pro.lastLat !== null && pro.lastLng !== null
        ? { lat: pro.lastLat, lng: pro.lastLng }
        : null;
    const schedule = [...upcoming.items]
      .sort((a, b) =>
        (a.scheduledAt ?? a.createdAt).localeCompare(
          b.scheduledAt ?? b.createdAt,
        ),
      )
      .map((b) => ({
        id: b.id,
        at: b.scheduledAt,
        serviceName:
          services.find((s) => s.id === b.serviceId)?.name ?? "Service",
        quantity: b.quantity,
        customerName: shortName(
          customers.find((c) => c.id === b.customerId)?.fullName ?? null,
        ),
        place: [b.address.label, b.address.city].filter(Boolean).join(", "),
        distanceKm: here
          ? Math.round(distanceKm(here, { lat: b.lat, lng: b.lng }) * 10) / 10
          : null,
        status: b.status,
      }));
    const firstOffer = pending[0];
    const offerBooking = firstOffer
      ? await this.bookings.findById(firstOffer.bookingId)
      : null;
    return {
      todayJobs: new Set(
        todayEntries.filter((e) => e.kind === "job").map((e) => e.bookingId),
      ).size,
      travelRadiusKm: pro.travelRadiusKm ?? 5,
      vacationMode: pro.vacationMode ?? false,
      schedule,
      offer:
        firstOffer && offerBooking
          ? {
              id: firstOffer.id,
              serviceName:
                services.find((s) => s.id === offerBooking.serviceId)?.name ??
                "Job",
              distanceKm: firstOffer.distanceKm,
              expiresAt: firstOffer.expiresAt,
            }
          : null,
      hotZone: await this.hotZone(),
      isOnline: pro.isOnline,
      verificationStatus: pro.verificationStatus,
      suspendedUntil: pro.suspendedUntil,
      suspensionReason: pro.suspensionReason,
      todayEarningsCents: today,
      ratingAvg: pro.ratingAvg,
      ratingCount: pro.ratingCount,
      completedJobs: pro.completedJobs,
      acceptanceRate: pro.offersReceived
        ? Math.round((pro.offersAccepted / pro.offersReceived) * 100)
        : null,
      availableBalanceCents: balance.availableCents,
      upcomingCount: upcoming.total,
    };
  }

  async getSettings(proId: string): Promise<ProSettingsDTO> {
    const [
      pro,
      rates,
      areaIds,
      slots,
      payout,
      services,
      areas,
      docs,
      profile,
      cats,
    ] = await Promise.all([
      this.pros.findProfile(proId),
      this.pros.listRates(proId),
      this.pros.listAreaIds(proId),
      this.pros.listAvailability(proId),
      this.pros.findPayoutAccount(proId),
      this.catalog.listServices(),
      this.catalog.listAreas(),
      this.pros.listDocuments(proId),
      this.profiles ? this.profiles.findById(proId) : Promise.resolve(null),
      this.catalog.listCategories(),
    ]);
    const p = assertFound(pro, "Pro");
    const docStatus = (t: string) => {
      const d = docs.find((x) => x.type === t);
      return d ? d.status : "missing";
    };
    const skillCats = [
      ...new Set(
        rates.map(
          (r) => services.find((s) => s.id === r.serviceId)?.categoryId,
        ),
      ),
    ]
      .map((id) => cats.find((c) => c.id === id)?.name)
      .filter((x): x is string => Boolean(x));
    return {
      bio: p.bio,
      yearsExperience: p.yearsExperience,
      avatarUrl: profile?.avatarUrl ?? null,
      fullName: profile?.fullName ?? null,
      homeBase: {
        label: p.homeLabel ?? null,
        lat: p.homeLat ?? null,
        lng: p.homeLng ?? null,
      },
      travelRadiusKm: p.travelRadiusKm ?? 5,
      vacationMode: p.vacationMode ?? false,
      breakStart: p.breakStart?.slice(0, 5) ?? null,
      breakEnd: p.breakEnd?.slice(0, 5) ?? null,
      skills: skillCats,
      verification: {
        governmentId: docStatus("government_id"),
        nbi: docStatus("nbi_clearance"),
        skills: (p.quizScore ?? 0) >= 16 ? "approved" : "pending",
      },
      rates: rates.map((r) => {
        const s = services.find((x) => x.id === r.serviceId);
        return {
          serviceId: r.serviceId,
          serviceName: s?.name ?? "",
          priceCents: r.priceCents,
          priceUnit: s?.priceUnit,
        };
      }),
      areas: areas.map((a) => ({
        id: a.id,
        name: a.name,
        selected: areaIds.includes(a.id),
      })),
      availability: slots,
      payoutAccount: payout
        ? {
            type: payout.type,
            accountName: payout.accountName,
            bankName: payout.bankName,
            last4: payout.accountLast4,
          }
        : null,
    };
  }

  async updateProfile(
    proId: string,
    patch: {
      bio?: string;
      yearsExperience?: number;
      fullName?: string;
      avatarUrl?: string;
    },
  ) {
    const { fullName, avatarUrl, ...pro } = patch;
    if ((fullName || avatarUrl) && this.profiles)
      await this.profiles.update(proId, {
        ...(fullName ? { fullName } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
      });
    return this.pros.updateProfile(proId, pro);
  }

  /** P7d · Service area: home base and how far the pro will travel. */
  async setHomeBase(
    proId: string,
    input: { label?: string; lat: number; lng: number; radiusKm: number },
  ) {
    const areas = await this.catalog.listAreas();
    const inside = areas.filter(
      (a) =>
        distanceKm(
          { lat: input.lat, lng: input.lng },
          { lat: a.centerLat, lng: a.centerLng },
        ) <=
        a.radiusKm + input.radiusKm,
    );
    if (!inside.length)
      throw new BusinessRuleError(
        "outside_service_area",
        "That home base is outside the areas BLUFORCE serves.",
      );
    await this.pros.updateProfile(proId, {
      homeLat: input.lat,
      homeLng: input.lng,
      homeLabel: input.label ?? null,
      travelRadiusKm: input.radiusKm,
    });
    await this.pros.setAreas(
      proId,
      inside.map((a) => a.id),
    );
  }

  /** Hot zone on Pro home: the area with the most open requests today. */
  private async hotZone(): Promise<ProDashboardDTO["hotZone"]> {
    const since = new Date(this.clock.now());
    since.setHours(0, 0, 0, 0);
    const open = await this.bookings.list({
      statuses: ["REQUESTED", "MATCHING"],
      page: 1,
      pageSize: 100,
    });
    const counts = new Map<string, number>();
    for (const b of open.items)
      if (b.createdAt >= since.toISOString())
        counts.set(b.address.city, (counts.get(b.address.city) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    return top && top[1] >= 2
      ? { area: top[0], window: "High demand right now" }
      : null;
  }

  async setRates(
    proId: string,
    rates: { serviceId: string; priceCents: number }[],
  ) {
    const services = await this.catalog.listServices();
    for (const r of rates) {
      const s = services.find((x) => x.id === r.serviceId);
      if (!s)
        throw new BusinessRuleError(
          "unknown_service",
          "One of the services isn’t available.",
        );
      if (s.basePriceCents !== null && r.priceCents < s.basePriceCents)
        throw new BusinessRuleError(
          "rate_below_minimum",
          `${s.name} starts at the catalog price; set your rate at or above it.`,
        );
    }
    await this.pros.setRates(proId, rates);
  }

  async setAreas(proId: string, areaIds: string[]) {
    const active = (await this.catalog.listAreas()).map((a) => a.id);
    if (areaIds.some((id) => !active.includes(id)))
      throw new BusinessRuleError(
        "unknown_area",
        "One of the areas isn’t served yet.",
      );
    await this.pros.setAreas(proId, areaIds);
  }

  async setAvailability(
    proId: string,
    slots: { weekday: number; start: string; end: string }[],
    extra: {
      breakStart?: string | null;
      breakEnd?: string | null;
      vacationMode?: boolean;
    } = {},
  ) {
    const mapped: AvailabilitySlot[] = slots.map((s) => ({
      weekday: s.weekday,
      startTime: s.start,
      endTime: s.end,
    }));
    if (mapped.some((s) => s.endTime <= s.startTime))
      throw new BusinessRuleError(
        "invalid_hours",
        "End time must be after start time.",
      );
    if (
      extra.breakStart &&
      extra.breakEnd &&
      extra.breakEnd <= extra.breakStart
    )
      throw new BusinessRuleError(
        "invalid_break",
        "Break must end after it starts.",
      );
    await this.pros.setAvailability(proId, mapped);
    const patch: Record<string, unknown> = {};
    if (extra.breakStart !== undefined) patch.breakStart = extra.breakStart;
    if (extra.breakEnd !== undefined) patch.breakEnd = extra.breakEnd;
    if (extra.vacationMode !== undefined) {
      patch.vacationMode = extra.vacationMode;
      if (extra.vacationMode) patch.isOnline = false;
    }
    if (Object.keys(patch).length) await this.pros.updateProfile(proId, patch);
  }

  /** Account numbers are encrypted at rest and never returned in full. */
  async setPayoutAccount(proId: string, input: PayoutAccountInput) {
    const number =
      input.type === "gcash" ? input.mobileNumber : input.accountNumber;
    await this.pros.upsertPayoutAccount({
      proId,
      type: input.type,
      accountName: input.accountName,
      bankName: input.type === "bank" ? input.bankName : null,
      accountNumber: this.cipher.encrypt(number),
      accountLast4: number.slice(-4),
    });
  }

  listReviews(proId: string, page: number, pageSize: number) {
    return this.reviews.listForSubject(proId, { page, pageSize });
  }
}

const shortName = (n: string | null) => {
  if (!n) return null;
  const [f, l] = n.trim().split(/\s+/);
  return l ? `${f} ${l[0]}.` : (f ?? null);
};
