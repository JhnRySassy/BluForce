import type {
  CategoryDTO,
  ProCardDTO,
  ProProfileDTO,
  ReviewsSummaryDTO,
  ServiceDetailDTO,
  ServiceDTO,
} from "@bluforce/shared";
import type {
  ICatalogRepository,
  IProfileRepository,
  IProRepository,
  IReviewRepository,
} from "../repositories/interfaces";
import { assertFound, NotFoundError } from "../core/errors";
import { distanceKm } from "../core/geo";
import type {
  ProProfile,
  Profile,
  Service,
  ServiceArea,
} from "../domain/records";
import type { StorageService } from "../providers/storage/StorageService";

/** Public catalog: categories (C), service details (D), find a pro (E), pro profile (F), coverage (A6/A6b). */
export class CatalogService {
  constructor(
    private readonly catalog: ICatalogRepository,
    private readonly pros: IProRepository,
    private readonly reviews: IReviewRepository,
    private readonly profiles: IProfileRepository,
    private readonly storage?: StorageService,
  ) {}

  async listCategories(): Promise<CategoryDTO[]> {
    const [cats, services] = await Promise.all([
      this.catalog.listCategories(),
      this.catalog.listServices(),
    ]);
    return cats.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      services: services.filter((s) => s.categoryId === c.id).map(serviceDTO),
    }));
  }

  async getService(id: string): Promise<ServiceDTO> {
    const s = assertFound(await this.catalog.findService(id), "Service");
    if (!s.isActive) throw new NotFoundError("Service");
    return serviceDTO(s);
  }

  /** D · Service details: rating, completed bookings and one recent good review. */
  async getServiceDetail(id: string): Promise<ServiceDetailDTO> {
    const s = await this.getService(id);
    const [stats, review] = await Promise.all([
      this.catalog.serviceStats(id),
      this.catalog.latestServiceReview(id),
    ]);
    return {
      ...s,
      ratingAvg: stats.ratingAvg,
      ratingCount: stats.ratingCount,
      bookings: stats.bookings,
      review:
        review && review.comment
          ? {
              authorName: firstNameInitial(review.authorName),
              city: review.city,
              rating: review.rating,
              comment: review.comment,
              createdAt: review.createdAt,
            }
          : null,
    };
  }

  /** B1 · Top pros near you. */
  async topPros(
    at?: { lat: number; lng: number },
    limit = 6,
  ): Promise<ProCardDTO[]> {
    const [rows, services] = await Promise.all([
      this.pros.listTop({ ...at, limit }),
      this.catalog.listServices(),
    ]);
    return Promise.all(
      rows.map(async (r) => {
        const rates = await this.pros.listRates(r.userId);
        const svc = services.find((s) => s.id === rates[0]?.serviceId);
        return proCard(
          r,
          r.profile,
          svc?.name ?? "Technician",
          rates[0]?.priceCents ?? null,
          r.distanceKm,
        );
      }),
    );
  }

  /** B2 · "24 verified pros available near BGC". */
  async nearby(
    lat: number,
    lng: number,
  ): Promise<{ count: number; area: string | null }> {
    const [count, area] = await Promise.all([
      this.pros.countOnlineNear(lat, lng, 10),
      this.coverageAt(lat, lng),
    ]);
    return { count, area: area?.name ?? null };
  }

  /** I21 · Pro reviews with the star breakdown. */
  async proReviews(
    proId: string,
    page: number,
    pageSize: number,
  ): Promise<ReviewsSummaryDTO> {
    const [pro, dist, list] = await Promise.all([
      this.pros.findProfile(proId),
      this.reviews.distribution(proId),
      this.reviews.listForSubject(proId, {
        page,
        pageSize,
        publishedOnly: true,
      }),
    ]);
    const p = assertFound(pro, "Pro");
    return {
      avg: p.ratingAvg,
      count: p.ratingCount,
      distribution: dist,
      total: list.total,
      items: list.items.map((r) => ({
        id: r.id,
        authorName: firstNameInitial(r.authorName),
        rating: r.rating,
        comment: r.comment,
        reply: r.reply,
        createdAt: r.createdAt,
        tags: r.tags ?? [],
        serviceName: r.serviceName ?? null,
      })),
    };
  }

  /** A6b · Outside service area: "Notify me". */
  joinWaitlist(email: string, lat?: number, lng?: number) {
    return this.catalog.addToWaitlist(email, lat ?? null, lng ?? null);
  }

  async search(q: string): Promise<ServiceDTO[]> {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return (await this.catalog.listServices())
      .filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(term))
      .slice(0, 20)
      .map(serviceDTO);
  }

  async listPros(
    serviceId: string,
    at?: { lat: number; lng: number },
  ): Promise<ProCardDTO[]> {
    const service = await this.getService(serviceId);
    const rows = await this.pros.listProsForService(service.id, {
      ...at,
      limit: 50,
    });
    return rows.map((r) =>
      proCard(r, r.profile, service.name, r.priceCents, r.distanceKm),
    );
  }

  async getPro(
    proId: string,
    at?: { lat: number; lng: number },
  ): Promise<ProProfileDTO> {
    const pro = assertFound(await this.pros.findProfile(proId), "Pro");
    if (pro.verificationStatus !== "approved") throw new NotFoundError("Pro");
    const [profile, rates, services, areaIds, areas, docs, reviews] =
      await Promise.all([
        this.profiles.findById(proId),
        this.pros.listRates(proId),
        this.catalog.listServices(),
        this.pros.listAreaIds(proId),
        this.catalog.listAreas(),
        this.pros.listDocuments(proId),
        this.reviews.listForSubject(proId, {
          page: 1,
          pageSize: 10,
          publishedOnly: true,
        }),
      ]);
    const skills = rates
      .map((r) => services.find((s) => s.id === r.serviceId)?.name)
      .filter((x): x is string => Boolean(x));
    const d =
      at && pro.lastLat !== null && pro.lastLng !== null
        ? distanceKm(at, { lat: pro.lastLat, lng: pro.lastLng })
        : null;
    const [onTime, dist] = await Promise.all([
      this.pros.onTimeRate(proId),
      this.reviews.distribution(proId),
    ]);
    const work = docs.filter((x) => x.type === "work_photo").slice(0, 9);
    const workPhotos = this.storage
      ? await this.storage.viewUrls(
          "pro-documents",
          work.map((w) => w.storagePath),
        )
      : [];
    const nbi = docs.find(
      (x) => x.type === "nbi_clearance" && x.status === "approved",
    );
    return {
      onTimeRate: onTime,
      memberSince: pro.createdAt,
      city: areas.find((a) => areaIds.includes(a.id))?.city ?? null,
      workPhotos,
      distribution: dist,
      rates: rates.flatMap((r) => {
        const s = services.find((x) => x.id === r.serviceId);
        return s
          ? [
              {
                serviceId: s.id,
                serviceName: s.name,
                priceCents: r.priceCents,
                priceUnit: s.priceUnit,
              },
            ]
          : [];
      }),
      checks: {
        governmentId: docs.some(
          (x) => x.type === "government_id" && x.status === "approved",
        ),
        nbiValidUntil: nbi?.expiresAt ?? (nbi ? "" : null),
        skillsPassed: (pro.quizScore ?? 0) >= 16,
      },
      ...proCard(
        pro,
        profile,
        skills[0] ?? "Technician",
        rates[0]?.priceCents ?? null,
        d,
      ),
      bio: pro.bio,
      yearsExperience: pro.yearsExperience,
      skills,
      areas: areas.filter((a) => areaIds.includes(a.id)).map((a) => a.name),
      certifications: docs
        .filter((x) => x.type === "certificate" && x.status === "approved")
        .map((x) => ({
          type: x.type,
          status: x.status,
          expiresAt: x.expiresAt,
        })),
      reviews: reviews.items.map((r) => ({
        id: r.id,
        authorName: firstNameInitial(r.authorName),
        rating: r.rating,
        comment: r.comment,
        reply: r.reply,
        createdAt: r.createdAt,
        tags: r.tags ?? [],
        serviceName: r.serviceName ?? null,
      })),
    };
  }

  listAreas(): Promise<ServiceArea[]> {
    return this.catalog.listAreas();
  }

  /** Returns the active area covering the point, or null (A6b · Outside service area). */
  async coverageAt(lat: number, lng: number): Promise<ServiceArea | null> {
    const areas = await this.catalog.listAreas();
    return (
      areas.find(
        (a) =>
          distanceKm({ lat, lng }, { lat: a.centerLat, lng: a.centerLng }) <=
          a.radiusKm,
      ) ?? null
    );
  }
}

export function serviceDTO(s: Service): ServiceDTO {
  return {
    id: s.id,
    categoryId: s.categoryId,
    slug: s.slug,
    name: s.name,
    description: s.description,
    inclusions: s.inclusions,
    checklist: s.checklist,
    basePriceCents: s.basePriceCents,
    priceUnit: s.priceUnit,
    estDuration: s.estDuration,
    isActive: s.isActive,
    variants: s.variants ?? [],
    group: s.displayGroup ?? "carpentry",
  };
}
function proCard(
  p: ProProfile,
  profile: Profile | null,
  specialty: string,
  priceCents: number | null,
  d: number | null,
): ProCardDTO {
  return {
    id: p.userId,
    fullName: profile?.fullName ?? "BLUFORCE Pro",
    avatarUrl: profile?.avatarUrl ?? null,
    specialty,
    verified: p.verificationStatus === "approved",
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    completedJobs: p.completedJobs,
    distanceKm: d,
    isOnline: p.isOnline && !p.vacationMode,
    priceCents,
    yearsExperience: p.yearsExperience,
  };
}
/** Privacy: show "Juan D." instead of full names on public reviews. */
export function firstNameInitial(name: string | null): string {
  if (!name) return "Customer";
  const [first, last] = name.trim().split(/\s+/);
  return last ? `${first} ${last[0]}.` : (first ?? "Customer");
}
