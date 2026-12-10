import type {
  IAuditRepository,
  IDisputeRepository,
  INotificationRepository,
  IReviewRepository,
} from "./interfaces";
import type {
  AuditEntry,
  Dispute,
  Notification,
  PageQuery,
  Review,
} from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

export class SupabaseDisputeRepository
  extends SupabaseRepository
  implements IDisputeRepository
{
  async create(
    d: Omit<
      Dispute,
      | "id"
      | "code"
      | "createdAt"
      | "status"
      | "resolution"
      | "resolutionNote"
      | "refundCents"
      | "resolvedBy"
      | "resolvedAt"
    >,
  ) {
    return toCamel<Dispute>(
      this.unwrap(
        await this.db.from("disputes").insert(toSnake(d)).select("*").single(),
        "opening case",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<Dispute>(
        this.maybe(
          await this.db.from("disputes").select("*").eq("id", id).maybeSingle(),
          "loading case",
        ),
      ) ?? null
    );
  }
  async list(q: PageQuery & { status?: string; type?: string }) {
    let query = this.db
      .from("disputes")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.status) query = query.eq("status", q.status);
    if (q.type) query = query.eq("type", q.type);
    const res = await query;
    return {
      items: this.many<Dispute>(this.unwrap(res, "listing cases")),
      total: res.count ?? 0,
    };
  }
  async resolve(
    id: string,
    r: {
      resolution: string;
      note: string;
      refundCents: number | null;
      resolvedBy: string;
    },
  ) {
    return toCamel<Dispute>(
      this.unwrap(
        await this.db
          .from("disputes")
          .update({
            status: "resolved",
            resolution: r.resolution,
            resolution_note: r.note,
            refund_cents: r.refundCents,
            resolved_by: r.resolvedBy,
            resolved_at: new Date().toISOString(),
          })
          .eq("id", id)
          .eq("status", "open")
          .select("*")
          .single(),
        "resolving case",
      ),
    );
  }
  async hasOpenForBooking(bookingId: string) {
    const res = await this.db
      .from("disputes")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", bookingId)
      .eq("status", "open");
    this.unwrap(res, "checking cases");
    return (res.count ?? 0) > 0;
  }
  async hasOpenForPro(proId: string) {
    const res = await this.db
      .from("disputes")
      .select("id, booking:bookings!inner(pro_id)", {
        count: "exact",
        head: true,
      })
      .eq("status", "open")
      .eq("type", "dispute")
      .eq("booking.pro_id", proId);
    this.unwrap(res, "checking cases");
    return (res.count ?? 0) > 0;
  }
}

export class SupabaseReviewRepository
  extends SupabaseRepository
  implements IReviewRepository
{
  async create(r: Omit<Review, "id" | "createdAt" | "reply">) {
    return toCamel<Review>(
      this.unwrap(
        await this.db.from("reviews").insert(toSnake(r)).select("*").single(),
        "saving review",
      ),
    );
  }
  async findByBooking(bookingId: string, direction: Review["direction"]) {
    return (
      toCamel<Review>(
        this.maybe(
          await this.db
            .from("reviews")
            .select("*")
            .eq("booking_id", bookingId)
            .eq("direction", direction)
            .maybeSingle(),
          "loading review",
        ),
      ) ?? null
    );
  }
  async findById(id: string) {
    return (
      toCamel<Review>(
        this.maybe(
          await this.db.from("reviews").select("*").eq("id", id).maybeSingle(),
          "loading review",
        ),
      ) ?? null
    );
  }
  async listForSubject(
    subjectId: string,
    q: PageQuery & { publishedOnly?: boolean },
  ) {
    let query = this.db
      .from("reviews")
      .select(
        "*, author:profiles!reviews_author_id_fkey(full_name), booking:bookings(service:services(name))",
        { count: "exact" },
      )
      .eq("subject_id", subjectId)
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.publishedOnly)
      query = query
        .eq("status", "published")
        .eq("direction", "customer_to_pro");
    const res = await query;
    return {
      items: (this.unwrap(res, "listing reviews") ?? []).map((r: any) => ({
        ...toCamel<Review>(r),
        authorName: r.author?.full_name ?? null,
        serviceName: r.booking?.service?.name ?? null,
      })),
      total: res.count ?? 0,
    };
  }
  async list(q: PageQuery & { status?: string; direction?: string }) {
    let query = this.db
      .from("reviews")
      .select(
        "*, author:profiles!reviews_author_id_fkey(full_name), subject:profiles!reviews_subject_id_fkey(full_name), booking:bookings!inner(code)",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.status) query = query.eq("status", q.status);
    if (q.direction) query = query.eq("direction", q.direction);
    const res = await query;
    return {
      items: (this.unwrap(res, "listing reviews") ?? []).map((r: any) => ({
        ...toCamel<Review>(r),
        authorName: r.author?.full_name ?? null,
        subjectName: r.subject?.full_name ?? null,
        bookingCode: r.booking?.code ?? "",
      })),
      total: res.count ?? 0,
    };
  }
  async update(id: string, patch: Partial<Review>) {
    this.unwrap(
      await this.db.from("reviews").update(toSnake(patch)).eq("id", id),
      "updating review",
    );
  }
  async aggregate(subjectId: string) {
    const rows =
      this.unwrap(
        await this.db
          .from("reviews")
          .select("rating")
          .eq("subject_id", subjectId)
          .eq("direction", "customer_to_pro")
          .neq("status", "hidden"),
        "aggregating reviews",
      ) ?? [];
    const list = rows as { rating: number }[];
    return {
      avg: list.length
        ? Math.round(
            (list.reduce((s, r) => s + r.rating, 0) / list.length) * 100,
          ) / 100
        : 0,
      count: list.length,
    };
  }
  async distribution(subjectId: string) {
    const rows =
      this.unwrap(
        await this.db
          .from("reviews")
          .select("rating")
          .eq("subject_id", subjectId)
          .eq("direction", "customer_to_pro")
          .eq("status", "published"),
        "counting stars",
      ) ?? [];
    const out = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<
      1 | 2 | 3 | 4 | 5,
      number
    >;
    for (const r of rows as { rating: 1 | 2 | 3 | 4 | 5 }[]) out[r.rating] += 1;
    return out;
  }
}

export class SupabaseNotificationRepository
  extends SupabaseRepository
  implements INotificationRepository
{
  async create(n: Omit<Notification, "id" | "createdAt" | "readAt">) {
    return toCamel<Notification>(
      this.unwrap(
        await this.db
          .from("notifications")
          .insert(toSnake(n))
          .select("*")
          .single(),
        "saving notification",
      ),
    );
  }
  async list(userId: string, q: PageQuery) {
    const res = await this.db
      .from("notifications")
      .select("*", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    return {
      items: this.many<Notification>(this.unwrap(res, "listing notifications")),
      total: res.count ?? 0,
    };
  }
  async markRead(userId: string, ids: string[] | "all") {
    let q = this.db
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);
    if (ids !== "all") q = q.in("id", ids);
    this.unwrap(await q, "marking notifications read");
  }
  async addPushToken(userId: string, token: string, platform: string) {
    this.unwrap(
      await this.db
        .from("push_tokens")
        .upsert({ token, user_id: userId, platform }),
      "saving push token",
    );
  }
  async listPushTokens(userId: string) {
    return (
      this.unwrap(
        await this.db.from("push_tokens").select("token").eq("user_id", userId),
        "listing push tokens",
      ) ?? []
    ).map((r: any) => r.token as string);
  }
  async removePushTokens(tokens: string[]) {
    if (tokens.length)
      this.unwrap(
        await this.db.from("push_tokens").delete().in("token", tokens),
        "removing push tokens",
      );
  }
  async removeAllPushTokens(userId: string) {
    this.unwrap(
      await this.db.from("push_tokens").delete().eq("user_id", userId),
      "removing push tokens",
    );
  }
}

export class SupabaseAuditRepository
  extends SupabaseRepository
  implements IAuditRepository
{
  async record(e: Omit<AuditEntry, "id" | "createdAt">) {
    this.unwrap(
      await this.db.from("audit_logs").insert(toSnake(e)),
      "writing audit log",
    );
  }
  async list(q: PageQuery) {
    const res = await this.db
      .from("audit_logs")
      .select("*, actor:profiles!audit_logs_actor_id_fkey(full_name)", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    return {
      items: (this.unwrap(res, "listing audit log") ?? []).map((r: any) => ({
        ...toCamel<AuditEntry>(r),
        actorName: r.actor?.full_name ?? null,
      })),
      total: res.count ?? 0,
    };
  }
}
