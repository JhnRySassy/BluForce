import type { ICatalogRepository, ISettingsRepository } from "./interfaces";
import type { Category, Service, ServiceArea } from "../domain/records";
import type { PlatformSettings } from "@bluforce/shared";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

export class SupabaseCatalogRepository extends SupabaseRepository implements ICatalogRepository {
  async listCategories() {
    return this.many<Category>(this.unwrap(await this.db.from("service_categories").select("*").order("sort"), "listing categories"));
  }
  async listServices(opts: { includeInactive?: boolean; categoryId?: string } = {}) {
    let q = this.db.from("services").select("*").order("name");
    if (!opts.includeInactive) q = q.eq("is_active", true);
    if (opts.categoryId) q = q.eq("category_id", opts.categoryId);
    return this.many<Service>(this.unwrap(await q, "listing services"));
  }
  async findService(id: string) {
    return toCamel<Service>(this.maybe(await this.db.from("services").select("*").eq("id", id).maybeSingle(), "loading service")) ?? null;
  }
  async createService(s: Omit<Service, "id">) {
    return toCamel<Service>(this.unwrap(await this.db.from("services").insert(toSnake(s)).select("*").single(), "creating service"));
  }
  async updateService(id: string, patch: Partial<Service>) {
    return toCamel<Service>(this.unwrap(await this.db.from("services").update(toSnake(patch)).eq("id", id).select("*").single(), "updating service"));
  }
  async listAreas(opts: { includeInactive?: boolean } = {}) {
    let q = this.db.from("service_areas").select("*").order("name");
    if (!opts.includeInactive) q = q.eq("is_active", true);
    return this.many<ServiceArea>(this.unwrap(await q, "listing areas"));
  }
  async updateArea(id: string, patch: Partial<ServiceArea>) {
    return toCamel<ServiceArea>(this.unwrap(await this.db.from("service_areas").update(toSnake(patch)).eq("id", id).select("*").single(), "updating area"));
  }
}

export class SupabaseSettingsRepository extends SupabaseRepository implements ISettingsRepository {
  async getAll(): Promise<Partial<PlatformSettings>> {
    const rows = this.unwrap(await this.db.from("platform_settings").select("key, value"), "loading settings") ?? [];
    return Object.fromEntries(rows.map((r: { key: string; value: unknown }) => [r.key, Number(r.value)]));
  }
  async set(values: Partial<PlatformSettings>, updatedBy: string) {
    const rows = Object.entries(values).filter(([, v]) => v !== undefined).map(([key, value]) => ({ key, value, updated_by: updatedBy, updated_at: new Date().toISOString() }));
    if (rows.length) this.unwrap(await this.db.from("platform_settings").upsert(rows), "saving settings");
  }
}
