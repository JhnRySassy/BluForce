import type { CategoryDTO, ProCardDTO, ProProfileDTO, ReviewsSummaryDTO, RulesDTO, ServiceDetailDTO, ServiceDTO } from "@bluforce/shared";
import type { ApiClient } from "@/lib/api";

export type Point = { lat: number; lng: number } | null | undefined;
const pt = (p: Point) => (p ? { lat: p.lat, lng: p.lng } : {});

/** Public catalog: categories (C), smart search (B2), service details (D), find a pro (E), pro profile (F) and coverage (A6/A6b). */
export class CatalogService {
  constructor(private readonly api: ApiClient) {}
  categories() { return this.api.get<CategoryDTO[]>("/catalog/categories"); }
  search(q: string) { return this.api.get<ServiceDTO[]>("/catalog/search", { q }); }
  service(id: string) { return this.api.get<ServiceDetailDTO>(`/catalog/services/${id}`); }
  prosFor(serviceId: string, at?: Point) { return this.api.get<ProCardDTO[]>(`/catalog/services/${serviceId}/pros`, pt(at)); }
  pro(id: string, at?: Point) { return this.api.get<ProProfileDTO>(`/catalog/pros/${id}`, pt(at)); }
  proReviews(id: string, page = 1) { return this.api.get<ReviewsSummaryDTO>(`/catalog/pros/${id}/reviews`, { page, pageSize: 30 }); }
  topPros(at?: Point) { return this.api.get<ProCardDTO[]>("/catalog/top-pros", pt(at)); }
  nearby(at: { lat: number; lng: number }) { return this.api.get<{ count: number; area: string | null }>("/catalog/nearby", at); }
  coverage(at: { lat: number; lng: number }) { return this.api.get<{ covered: boolean; area: string | null }>("/catalog/coverage", at); }
  joinWaitlist(email: string, at?: Point) { return this.api.post<void>("/catalog/waitlist", { email, ...pt(at) }); }
  rules() { return this.api.get<RulesDTO>("/catalog/rules"); }
}
