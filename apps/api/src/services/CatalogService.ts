import type { CategoryDTO, ProCardDTO, ProProfileDTO, ServiceDTO } from "@bluforce/shared";
import type { ICatalogRepository, IProfileRepository, IProRepository, IReviewRepository } from "../repositories/interfaces";
import { assertFound, NotFoundError } from "../core/errors";
import { distanceKm } from "../core/geo";
import type { ProProfile, Profile, Service, ServiceArea } from "../domain/records";

/** Public catalog: categories (C), service details (D), find a pro (E), pro profile (F), coverage (A6/A6b). */
export class CatalogService {
  constructor(
    private readonly catalog: ICatalogRepository,
    private readonly pros: IProRepository,
    private readonly reviews: IReviewRepository,
    private readonly profiles: IProfileRepository,
  ) {}

  async listCategories(): Promise<CategoryDTO[]> {
    const [cats, services] = await Promise.all([this.catalog.listCategories(), this.catalog.listServices()]);
    return cats.map((c) => ({ id: c.id, slug: c.slug, name: c.name, services: services.filter((s) => s.categoryId === c.id).map(serviceDTO) }));
  }

  async getService(id: string): Promise<ServiceDTO> {
    const s = assertFound(await this.catalog.findService(id), "Service");
    if (!s.isActive) throw new NotFoundError("Service");
    return serviceDTO(s);
  }

  async search(q: string): Promise<ServiceDTO[]> {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return (await this.catalog.listServices()).filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(term)).slice(0, 20).map(serviceDTO);
  }

  async listPros(serviceId: string, at?: { lat: number; lng: number }): Promise<ProCardDTO[]> {
    const service = await this.getService(serviceId);
    const rows = await this.pros.listProsForService(service.id, { ...at, limit: 50 });
    return rows.map((r) => proCard(r, r.profile, service.name, r.priceCents, r.distanceKm));
  }

  async getPro(proId: string, at?: { lat: number; lng: number }): Promise<ProProfileDTO> {
    const pro = assertFound(await this.pros.findProfile(proId), "Pro");
    if (pro.verificationStatus !== "approved") throw new NotFoundError("Pro");
    const [profile, rates, services, areaIds, areas, docs, reviews] = await Promise.all([
      this.profiles.findById(proId), this.pros.listRates(proId), this.catalog.listServices(), this.pros.listAreaIds(proId),
      this.catalog.listAreas(), this.pros.listDocuments(proId), this.reviews.listForSubject(proId, { page: 1, pageSize: 10, publishedOnly: true }),
    ]);
    const skills = rates.map((r) => services.find((s) => s.id === r.serviceId)?.name).filter((x): x is string => Boolean(x));
    const d = at && pro.lastLat !== null && pro.lastLng !== null ? distanceKm(at, { lat: pro.lastLat, lng: pro.lastLng }) : null;
    return {
      ...proCard(pro, profile, skills[0] ?? "Technician", rates[0]?.priceCents ?? null, d),
      bio: pro.bio, yearsExperience: pro.yearsExperience, skills,
      areas: areas.filter((a) => areaIds.includes(a.id)).map((a) => a.name),
      certifications: docs.filter((x) => x.type === "certificate" && x.status === "approved").map((x) => ({ type: x.type, status: x.status, expiresAt: x.expiresAt })),
      reviews: reviews.items.map((r) => ({ id: r.id, authorName: firstNameInitial(r.authorName), rating: r.rating, comment: r.comment, reply: r.reply, createdAt: r.createdAt })),
    };
  }

  listAreas(): Promise<ServiceArea[]> { return this.catalog.listAreas(); }

  /** Returns the active area covering the point, or null (A6b · Outside service area). */
  async coverageAt(lat: number, lng: number): Promise<ServiceArea | null> {
    const areas = await this.catalog.listAreas();
    return areas.find((a) => distanceKm({ lat, lng }, { lat: a.centerLat, lng: a.centerLng }) <= a.radiusKm) ?? null;
  }
}

export function serviceDTO(s: Service): ServiceDTO {
  return { id: s.id, categoryId: s.categoryId, slug: s.slug, name: s.name, description: s.description, inclusions: s.inclusions, basePriceCents: s.basePriceCents, priceUnit: s.priceUnit, estDuration: s.estDuration, isActive: s.isActive };
}
function proCard(p: ProProfile, profile: Profile | null, specialty: string, priceCents: number | null, d: number | null): ProCardDTO {
  return { id: p.userId, fullName: profile?.fullName ?? "BLUFORCE Pro", avatarUrl: profile?.avatarUrl ?? null, specialty, verified: p.verificationStatus === "approved", ratingAvg: p.ratingAvg, ratingCount: p.ratingCount, completedJobs: p.completedJobs, distanceKm: d, isOnline: p.isOnline, priceCents };
}
/** Privacy: show "Juan D." instead of full names on public reviews. */
export function firstNameInitial(name: string | null): string {
  if (!name) return "Customer";
  const [first, last] = name.trim().split(/\s+/);
  return last ? `${first} ${last[0]}.` : first ?? "Customer";
}
