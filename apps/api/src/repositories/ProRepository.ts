import type { CandidatePro, IProRepository } from "./interfaces";
import type {
  AvailabilitySlot,
  DocumentType,
  PageQuery,
  PayoutAccount,
  ProDocument,
  ProProfile,
  ProRate,
  Profile,
} from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";
import { distanceKm } from "../core/geo";

const mapPro = (r: any): ProProfile => ({
  ...toCamel<ProProfile>(r),
  ratingAvg: Number(r.rating_avg ?? 0),
});
const PROFILE = "profile:profiles!pro_profiles_user_id_fkey(*)";

export class SupabaseProRepository
  extends SupabaseRepository
  implements IProRepository
{
  async findProfile(userId: string) {
    const r = this.maybe(
      await this.db
        .from("pro_profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle(),
      "loading pro profile",
    );
    return r ? mapPro(r) : null;
  }
  async createProfile(userId: string) {
    return mapPro(
      this.unwrap(
        await this.db
          .from("pro_profiles")
          .upsert(
            { user_id: userId },
            { onConflict: "user_id", ignoreDuplicates: false },
          )
          .select("*")
          .single(),
        "creating pro profile",
      ),
    );
  }
  async updateProfile(userId: string, patch: Partial<ProProfile>) {
    return mapPro(
      this.unwrap(
        await this.db
          .from("pro_profiles")
          .update(toSnake(patch))
          .eq("user_id", userId)
          .select("*")
          .single(),
        "updating pro profile",
      ),
    );
  }
  async incrementStats(
    userId: string,
    s: {
      offersReceived?: number;
      offersAccepted?: number;
      completedJobs?: number;
      warnings?: number;
    },
  ) {
    const cur = await this.findProfile(userId);
    if (!cur) return;
    await this.updateProfile(userId, {
      offersReceived: cur.offersReceived + (s.offersReceived ?? 0),
      offersAccepted: cur.offersAccepted + (s.offersAccepted ?? 0),
      completedJobs: cur.completedJobs + (s.completedJobs ?? 0),
      warnings: cur.warnings + (s.warnings ?? 0),
    });
  }
  async list(q: PageQuery & { status?: string; search?: string }) {
    let query = this.db
      .from("pro_profiles")
      .select(`*, ${PROFILE}`, { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.status) query = query.eq("verification_status", q.status);
    const res = await query;
    let items = (this.unwrap(res, "listing pros") ?? []).map((r: any) => ({
      ...mapPro(r),
      profile: r.profile ? toCamel<Profile>(r.profile) : null,
    }));
    if (q.search) {
      const s = q.search.toLowerCase();
      items = items.filter((i) =>
        i.profile?.fullName?.toLowerCase().includes(s),
      );
    }
    return { items, total: res.count ?? items.length };
  }
  async listDocuments(proId: string) {
    return this.many<ProDocument>(
      this.unwrap(
        await this.db
          .from("pro_documents")
          .select("*")
          .eq("pro_id", proId)
          .order("created_at", { ascending: false }),
        "listing documents",
      ),
    );
  }
  async addDocument(
    d: Omit<ProDocument, "id" | "createdAt" | "status" | "reviewerNote">,
  ) {
    return toCamel<ProDocument>(
      this.unwrap(
        await this.db
          .from("pro_documents")
          .insert(toSnake(d))
          .select("*")
          .single(),
        "saving document",
      ),
    );
  }
  async reviewDocuments(
    proId: string,
    types: DocumentType[] | "all",
    status: "approved" | "rejected",
    note: string | null,
    reviewer: string,
  ) {
    let q = this.db
      .from("pro_documents")
      .update({ status, reviewer_note: note, reviewed_by: reviewer })
      .eq("pro_id", proId)
      .eq("status", "pending");
    if (types !== "all") q = q.in("type", types);
    this.unwrap(await q, "reviewing documents");
  }
  async listRates(proId: string) {
    return this.many<ProRate>(
      this.unwrap(
        await this.db.from("pro_services").select("*").eq("pro_id", proId),
        "listing rates",
      ),
    );
  }
  async findRate(proId: string, serviceId: string) {
    return (
      toCamel<ProRate>(
        this.maybe(
          await this.db
            .from("pro_services")
            .select("*")
            .eq("pro_id", proId)
            .eq("service_id", serviceId)
            .maybeSingle(),
          "loading rate",
        ),
      ) ?? null
    );
  }
  async setRates(proId: string, rates: Omit<ProRate, "proId">[]) {
    this.unwrap(
      await this.db.from("pro_services").delete().eq("pro_id", proId),
      "clearing rates",
    );
    if (rates.length)
      this.unwrap(
        await this.db
          .from("pro_services")
          .insert(
            rates.map((r) => ({
              pro_id: proId,
              service_id: r.serviceId,
              price_cents: r.priceCents,
            })),
          ),
        "saving rates",
      );
  }
  async listAreaIds(proId: string) {
    return (
      this.unwrap(
        await this.db
          .from("pro_service_areas")
          .select("area_id")
          .eq("pro_id", proId),
        "listing areas",
      ) ?? []
    ).map((r: any) => r.area_id as string);
  }
  async setAreas(proId: string, areaIds: string[]) {
    this.unwrap(
      await this.db.from("pro_service_areas").delete().eq("pro_id", proId),
      "clearing areas",
    );
    if (areaIds.length)
      this.unwrap(
        await this.db
          .from("pro_service_areas")
          .insert(areaIds.map((a) => ({ pro_id: proId, area_id: a }))),
        "saving areas",
      );
  }
  async listAvailability(proId: string) {
    return (
      this.unwrap(
        await this.db
          .from("pro_availability")
          .select("weekday, start_time, end_time")
          .eq("pro_id", proId)
          .order("weekday"),
        "listing availability",
      ) ?? []
    ).map((r: any) => toCamel<AvailabilitySlot>(r));
  }
  async setAvailability(proId: string, slots: AvailabilitySlot[]) {
    this.unwrap(
      await this.db.from("pro_availability").delete().eq("pro_id", proId),
      "clearing availability",
    );
    if (slots.length)
      this.unwrap(
        await this.db
          .from("pro_availability")
          .insert(
            slots.map((s) => ({
              pro_id: proId,
              weekday: s.weekday,
              start_time: s.startTime,
              end_time: s.endTime,
            })),
          ),
        "saving availability",
      );
  }
  async findPayoutAccount(proId: string) {
    return (
      toCamel<PayoutAccount>(
        this.maybe(
          await this.db
            .from("payout_accounts")
            .select("*")
            .eq("pro_id", proId)
            .maybeSingle(),
          "loading payout account",
        ),
      ) ?? null
    );
  }
  async upsertPayoutAccount(a: PayoutAccount) {
    this.unwrap(
      await this.db
        .from("payout_accounts")
        .upsert({ ...toSnake(a), updated_at: new Date().toISOString() }),
      "saving payout account",
    );
  }
  async findCandidates(q: {
    serviceId: string;
    lat: number;
    lng: number;
    radiusKm: number;
    exclude: string[];
    limit: number;
  }): Promise<CandidatePro[]> {
    const rows =
      this.unwrap(
        await this.db.rpc("find_candidate_pros", {
          p_service_id: q.serviceId,
          p_lat: q.lat,
          p_lng: q.lng,
          p_radius_km: q.radiusKm,
          p_exclude: q.exclude,
          p_limit: q.limit,
        }),
        "finding pros",
      ) ?? [];
    return (rows as any[]).map((r) => ({
      proId: r.pro_id,
      distanceKm: Number(r.distance_km),
      ratingAvg: Number(r.rating_avg),
      priceCents: r.price_cents,
    }));
  }
  async listProsForService(
    serviceId: string,
    q: { lat?: number; lng?: number; limit: number },
  ) {
    const rows =
      this.unwrap(
        await this.db
          .from("pro_services")
          .select(`price_cents, pro:pro_profiles!inner(*, ${PROFILE})`)
          .eq("service_id", serviceId)
          .eq("pro.verification_status", "approved")
          .limit(q.limit),
        "listing pros for service",
      ) ?? [];
    return (rows as any[])
      .map((r) => {
        const pro = mapPro(r.pro);
        const d =
          q.lat !== undefined &&
          q.lng !== undefined &&
          pro.lastLat !== null &&
          pro.lastLng !== null
            ? distanceKm(
                { lat: q.lat, lng: q.lng },
                { lat: pro.lastLat, lng: pro.lastLng },
              )
            : null;
        return {
          ...pro,
          profile: r.pro.profile ? toCamel<Profile>(r.pro.profile) : null,
          priceCents: r.price_cents as number,
          distanceKm: d,
        };
      })
      .sort(
        (a, b) =>
          Number(b.isOnline) - Number(a.isOnline) ||
          (a.distanceKm ?? 999) - (b.distanceKm ?? 999) ||
          b.ratingAvg - a.ratingAvg,
      );
  }
  async onTimeRate(proId: string) {
    const v = this.unwrap(
      await this.db.rpc("pro_on_time_rate", { p_pro_id: proId }),
      "loading on-time rate",
    ) as number | null;
    return v === null || v === undefined ? null : Number(v);
  }
  async listTop(q: { lat?: number; lng?: number; limit: number }) {
    const rows =
      this.unwrap(
        await this.db
          .from("pro_profiles")
          .select(`*, ${PROFILE}`)
          .eq("verification_status", "approved")
          .order("rating_avg", { ascending: false })
          .limit(Math.max(q.limit * 4, 20)),
        "listing top pros",
      ) ?? [];
    return (rows as any[])
      .map((r) => {
        const pro = mapPro(r);
        const d =
          q.lat !== undefined &&
          q.lng !== undefined &&
          pro.lastLat !== null &&
          pro.lastLng !== null
            ? distanceKm(
                { lat: q.lat, lng: q.lng },
                { lat: pro.lastLat, lng: pro.lastLng },
              )
            : null;
        return {
          ...pro,
          profile: r.profile ? toCamel<Profile>(r.profile) : null,
          distanceKm: d,
        };
      })
      .filter((p) => p.distanceKm === null || p.distanceKm <= 15)
      .sort(
        (a, b) =>
          Number(b.isOnline) - Number(a.isOnline) ||
          b.ratingAvg - a.ratingAvg ||
          (a.distanceKm ?? 99) - (b.distanceKm ?? 99),
      )
      .slice(0, q.limit);
  }
  async countOnlineNear(lat: number, lng: number, radiusKm: number) {
    const rows =
      this.unwrap(
        await this.db
          .from("pro_profiles")
          .select("last_lat, last_lng")
          .eq("verification_status", "approved")
          .eq("is_online", true)
          .eq("vacation_mode", false)
          .not("last_lat", "is", null),
        "counting pros",
      ) ?? [];
    return (rows as { last_lat: number; last_lng: number }[]).filter(
      (r) =>
        distanceKm({ lat, lng }, { lat: r.last_lat, lng: r.last_lng }) <=
        radiusKm,
    ).length;
  }
  async listExpiringDocuments(withinDays: number) {
    const until = new Date(Date.now() + withinDays * 86_400_000)
      .toISOString()
      .slice(0, 10);
    return this.many<ProDocument>(
      this.unwrap(
        await this.db
          .from("pro_documents")
          .select("*")
          .eq("status", "approved")
          .not("expires_at", "is", null)
          .lte("expires_at", until),
        "listing expiring documents",
      ),
    );
  }
}
