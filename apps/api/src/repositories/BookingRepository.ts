import {
  bookingStateMachine,
  type ActorRole,
  type BookingStatus,
} from "@bluforce/shared";
import type {
  BookingListQuery,
  IBookingRepository,
  IMessageRepository,
  IOfferRepository,
} from "./interfaces";
import type {
  Booking,
  BookingEvent,
  ExtraWork,
  Message,
  NewBooking,
  Offer,
  Reschedule,
} from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

export class SupabaseBookingRepository
  extends SupabaseRepository
  implements IBookingRepository
{
  async create(b: NewBooking) {
    return toCamel<Booking>(
      this.unwrap(
        await this.db.from("bookings").insert(toSnake(b)).select("*").single(),
        "creating booking",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<Booking>(
        this.maybe(
          await this.db.from("bookings").select("*").eq("id", id).maybeSingle(),
          "loading booking",
        ),
      ) ?? null
    );
  }
  async findByIdempotencyKey(customerId: string, key: string) {
    return (
      toCamel<Booking>(
        this.maybe(
          await this.db
            .from("bookings")
            .select("*")
            .eq("customer_id", customerId)
            .eq("idempotency_key", key)
            .maybeSingle(),
          "loading booking by key",
        ),
      ) ?? null
    );
  }
  async listByStatusUpdatedBefore(status: BookingStatus, before: Date) {
    return this.many<Booking>(
      this.unwrap(
        await this.db
          .from("bookings")
          .select("*")
          .eq("status", status)
          .lte("updated_at", before.toISOString())
          .limit(200),
        "listing stale bookings",
      ),
    );
  }
  async list(q: BookingListQuery) {
    let query = this.db
      .from("bookings")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.customerId) query = query.eq("customer_id", q.customerId);
    if (q.proId) query = query.eq("pro_id", q.proId);
    if (q.statuses?.length) query = query.in("status", q.statuses);
    if (q.search) query = query.ilike("code", `%${q.search}%`);
    const res = await query;
    return {
      items: this.many<Booking>(this.unwrap(res, "listing bookings")),
      total: res.count ?? 0,
    };
  }
  async transition(
    id: string,
    from: BookingStatus,
    to: BookingStatus,
    actor: { id: string | null; role: string },
    note: string | null,
    patch: {
      proId?: string;
      clearPro?: boolean;
      scheduledAt?: string;
      cancelledReason?: string;
      cancelledBy?: string;
    } = {},
  ) {
    // Defence in depth: services check their own rules; this stops a status move the lifecycle never allows.
    if (actor.role !== "admin")
      bookingStateMachine.assert(from, to, actor.role as ActorRole);
    const p: Record<string, unknown> = {};
    if (patch.proId) p.pro_id = patch.proId;
    if (patch.clearPro) p.clear_pro = true;
    if (patch.scheduledAt) p.scheduled_at = patch.scheduledAt;
    if (patch.cancelledReason) p.cancelled_reason = patch.cancelledReason;
    if (patch.cancelledBy) p.cancelled_by = patch.cancelledBy;
    const rows = this.unwrap(
      await this.db.rpc("transition_booking", {
        p_booking_id: id,
        p_from: from,
        p_to: to,
        p_actor: actor.id,
        p_actor_role: actor.role,
        p_note: note,
        p_patch: p,
      }),
      "changing booking status",
    ) as any[] | null;
    return rows && rows.length ? toCamel<Booking>(rows[0]) : null;
  }
  async update(id: string, patch: Partial<Booking>) {
    return toCamel<Booking>(
      this.unwrap(
        await this.db
          .from("bookings")
          .update(toSnake(patch))
          .eq("id", id)
          .select("*")
          .single(),
        "updating booking",
      ),
    );
  }
  async countForCustomer(customerId: string) {
    const res = await this.db
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", customerId);
    this.unwrap(res, "counting bookings");
    return res.count ?? 0;
  }
  async listEvents(bookingId: string) {
    return this.many<BookingEvent>(
      this.unwrap(
        await this.db
          .from("booking_events")
          .select("*")
          .eq("booking_id", bookingId)
          .order("created_at"),
        "listing booking events",
      ),
    );
  }
  async addExtraWork(e: Omit<ExtraWork, "id" | "createdAt" | "status">) {
    return toCamel<ExtraWork>(
      this.unwrap(
        await this.db
          .from("extra_work_requests")
          .insert(toSnake(e))
          .select("*")
          .single(),
        "saving extra work",
      ),
    );
  }
  async listExtraWork(bookingId: string) {
    return this.many<ExtraWork>(
      this.unwrap(
        await this.db
          .from("extra_work_requests")
          .select("*")
          .eq("booking_id", bookingId)
          .order("created_at"),
        "listing extra work",
      ),
    );
  }
  async decideExtraWork(id: string, status: "approved" | "declined") {
    return toCamel<ExtraWork>(
      this.unwrap(
        await this.db
          .from("extra_work_requests")
          .update({ status, decided_at: new Date().toISOString() })
          .eq("id", id)
          .eq("status", "pending")
          .select("*")
          .single(),
        "deciding extra work",
      ),
    );
  }
  async addReschedule(r: Omit<Reschedule, "id" | "createdAt" | "status">) {
    return toCamel<Reschedule>(
      this.unwrap(
        await this.db
          .from("reschedule_requests")
          .insert(toSnake(r))
          .select("*")
          .single(),
        "saving reschedule",
      ),
    );
  }
  async findPendingReschedule(bookingId: string) {
    return (
      toCamel<Reschedule>(
        this.maybe(
          await this.db
            .from("reschedule_requests")
            .select("*")
            .eq("booking_id", bookingId)
            .eq("status", "pending")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
          "loading reschedule",
        ),
      ) ?? null
    );
  }
  async decideReschedule(id: string, status: "accepted" | "declined") {
    this.unwrap(
      await this.db.from("reschedule_requests").update({ status }).eq("id", id),
      "deciding reschedule",
    );
  }
  async listAwaitingConfirmationBefore(before: Date) {
    return this.many<Booking>(
      this.unwrap(
        await this.db
          .from("bookings")
          .select("*")
          .eq("status", "AWAITING_CONFIRMATION")
          .lte("updated_at", before.toISOString()),
        "listing bookings to auto-confirm",
      ),
    );
  }
  async countByStatusSince(since: Date) {
    const rows =
      this.unwrap(
        await this.db
          .from("bookings")
          .select("status")
          .gte("created_at", since.toISOString()),
        "counting bookings",
      ) ?? [];
    return (rows as { status: string }[]).reduce<Record<string, number>>(
      (acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }),
      {},
    );
  }
  async sumFeesSince(since: Date) {
    const rows =
      this.unwrap(
        await this.db
          .from("bookings")
          .select("service_fee_cents, platform_fee_cents")
          .in("status", ["COMPLETED", "PAID"])
          .gte("created_at", since.toISOString()),
        "summing platform revenue",
      ) ?? [];
    return (
      rows as { service_fee_cents: number; platform_fee_cents: number }[]
    ).reduce(
      (s, r) => ({
        serviceFeeCents: s.serviceFeeCents + r.service_fee_cents,
        platformFeeCents: s.platformFeeCents + r.platform_fee_cents,
      }),
      { serviceFeeCents: 0, platformFeeCents: 0 },
    );
  }

  async listTrendRowsSince(since: Date) {
    const rows =
      this.unwrap(
        await this.db
          .from("bookings")
          .select(
            "created_at, status, total_cents, service_fee_cents, platform_fee_cents",
          )
          .gte("created_at", since.toISOString())
          .order("created_at", { ascending: true })
          .range(0, 19_999),
        "loading booking trend",
      ) ?? [];
    return (
      rows as {
        created_at: string;
        status: string;
        total_cents: number;
        service_fee_cents: number;
        platform_fee_cents: number;
      }[]
    ).map((r) => ({
      createdAt: r.created_at,
      status: r.status,
      totalCents: r.total_cents,
      serviceFeeCents: r.service_fee_cents,
      platformFeeCents: r.platform_fee_cents,
    }));
  }
  async sumGmvSince(since: Date) {
    const rows =
      this.unwrap(
        await this.db
          .from("bookings")
          .select("total_cents")
          .in("status", ["COMPLETED", "PAID"])
          .gte("created_at", since.toISOString()),
        "summing GMV",
      ) ?? [];
    return (rows as { total_cents: number }[]).reduce(
      (s, r) => s + r.total_cents,
      0,
    );
  }
}

export class SupabaseOfferRepository
  extends SupabaseRepository
  implements IOfferRepository
{
  async create(o: Omit<Offer, "id" | "createdAt" | "status">) {
    return toCamel<Offer>(
      this.unwrap(
        await this.db
          .from("booking_offers")
          .insert(toSnake(o))
          .select("*")
          .single(),
        "creating offer",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<Offer>(
        this.maybe(
          await this.db
            .from("booking_offers")
            .select("*")
            .eq("id", id)
            .maybeSingle(),
          "loading offer",
        ),
      ) ?? null
    );
  }
  async listByBooking(bookingId: string) {
    return this.many<Offer>(
      this.unwrap(
        await this.db
          .from("booking_offers")
          .select("*")
          .eq("booking_id", bookingId),
        "listing offers",
      ),
    );
  }
  async listPendingForPro(proId: string) {
    return this.many<Offer>(
      this.unwrap(
        await this.db
          .from("booking_offers")
          .select("*")
          .eq("pro_id", proId)
          .eq("status", "pending")
          .gt("expires_at", new Date().toISOString()),
        "listing pro offers",
      ),
    );
  }
  async listExpired(now: Date) {
    return this.many<Offer>(
      this.unwrap(
        await this.db
          .from("booking_offers")
          .select("*")
          .eq("status", "pending")
          .lte("expires_at", now.toISOString())
          .limit(200),
        "listing expired offers",
      ),
    );
  }
  async setStatus(id: string, from: Offer["status"], to: Offer["status"]) {
    const rows =
      this.unwrap(
        await this.db
          .from("booking_offers")
          .update({ status: to, responded_at: new Date().toISOString() })
          .eq("id", id)
          .eq("status", from)
          .select("id"),
        "updating offer",
      ) ?? [];
    return (rows as unknown[]).length > 0;
  }
  async setDeclineReason(id: string, reason: string) {
    this.unwrap(
      await this.db
        .from("booking_offers")
        .update({ decline_reason: reason })
        .eq("id", id),
      "saving decline reason",
    );
  }
  async cancelPendingForBooking(bookingId: string) {
    this.unwrap(
      await this.db
        .from("booking_offers")
        .update({ status: "cancelled" })
        .eq("booking_id", bookingId)
        .eq("status", "pending"),
      "cancelling offers",
    );
  }
}

export class SupabaseMessageRepository
  extends SupabaseRepository
  implements IMessageRepository
{
  async list(bookingId: string, limit: number) {
    return this.many<Message>(
      this.unwrap(
        await this.db
          .from("messages")
          .select("*")
          .eq("booking_id", bookingId)
          .order("created_at")
          .limit(limit),
        "listing messages",
      ),
    );
  }
  async latestByBookings(bookingIds: string[]) {
    if (!bookingIds.length) return [];
    const rows = this.many<Message>(
      this.unwrap(
        await this.db
          .from("messages")
          .select("*")
          .in("booking_id", bookingIds)
          .order("created_at", { ascending: false })
          .limit(500),
        "listing conversations",
      ),
    );
    const seen = new Set<string>();
    return rows.filter((m) =>
      seen.has(m.bookingId) ? false : (seen.add(m.bookingId), true),
    );
  }
  async create(m: Omit<Message, "id" | "createdAt">) {
    return toCamel<Message>(
      this.unwrap(
        await this.db.from("messages").insert(toSnake(m)).select("*").single(),
        "sending message",
      ),
    );
  }
}
