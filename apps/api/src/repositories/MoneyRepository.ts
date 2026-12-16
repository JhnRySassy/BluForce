import type {
  IDueRepository,
  ILedgerRepository,
  IPaymentRepository,
  IPromoRepository,
} from "./interfaces";
import type {
  Credit,
  DueEntry,
  DuePayment,
  LedgerEntry,
  PageQuery,
  Payment,
  Payout,
  Promo,
  Refund,
} from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

export class SupabasePaymentRepository
  extends SupabaseRepository
  implements IPaymentRepository
{
  async create(
    p: Omit<
      Payment,
      | "id"
      | "createdAt"
      | "refundedCents"
      | "failureReason"
      | "providerPaymentId"
    >,
  ) {
    return toCamel<Payment>(
      this.unwrap(
        await this.db.from("payments").insert(toSnake(p)).select("*").single(),
        "creating payment",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<Payment>(
        this.maybe(
          await this.db.from("payments").select("*").eq("id", id).maybeSingle(),
          "loading payment",
        ),
      ) ?? null
    );
  }
  async findByProviderRef(provider: string, ref: string) {
    return (
      toCamel<Payment>(
        this.maybe(
          await this.db
            .from("payments")
            .select("*")
            .eq("provider", provider)
            .eq("provider_ref", ref)
            .maybeSingle(),
          "loading payment",
        ),
      ) ?? null
    );
  }
  async listByBooking(bookingId: string) {
    return this.many<Payment>(
      this.unwrap(
        await this.db
          .from("payments")
          .select("*")
          .eq("booking_id", bookingId)
          .order("created_at"),
        "listing payments",
      ),
    );
  }
  async update(id: string, patch: Partial<Payment>) {
    return toCamel<Payment>(
      this.unwrap(
        await this.db
          .from("payments")
          .update(toSnake(patch))
          .eq("id", id)
          .select("*")
          .single(),
        "updating payment",
      ),
    );
  }
  async list(q: PageQuery & { status?: string }) {
    let query = this.db
      .from("payments")
      .select(
        "*, booking:bookings!inner(code, customer:profiles!bookings_customer_id_fkey(full_name))",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.status) query = query.eq("status", q.status);
    const res = await query;
    const items = (this.unwrap(res, "listing payments") ?? []).map(
      (r: any) => ({
        ...toCamel<Payment>(r),
        bookingCode: r.booking?.code ?? "",
        customerName: r.booking?.customer?.full_name ?? null,
      }),
    );
    return { items, total: res.count ?? 0 };
  }
  async createRefund(r: Omit<Refund, "id" | "createdAt">) {
    return toCamel<Refund>(
      this.unwrap(
        await this.db.from("refunds").insert(toSnake(r)).select("*").single(),
        "creating refund",
      ),
    );
  }
  async updateRefund(id: string, patch: Partial<Refund>) {
    this.unwrap(
      await this.db.from("refunds").update(toSnake(patch)).eq("id", id),
      "updating refund",
    );
  }
  async listForCustomer(customerId: string, limit: number) {
    const rows =
      this.unwrap(
        await this.db
          .from("payments")
          .select(
            "*, booking:bookings!inner(code, customer_id, service:services(name))",
          )
          .eq("booking.customer_id", customerId)
          .in("status", [
            "paid",
            "refunded",
            "partially_refunded",
            "cash_collected",
          ])
          .order("created_at", { ascending: false })
          .limit(limit),
        "listing transactions",
      ) ?? [];
    return (rows as any[]).map((r) => ({
      ...toCamel<Payment>(r),
      serviceName: r.booking?.service?.name ?? "Service",
      bookingCode: r.booking?.code ?? "",
    }));
  }
  async listRefunds(q: PageQuery) {
    const res = await this.db
      .from("refunds")
      .select(
        "*, payment:payments!inner(booking_id, booking:bookings!inner(code))",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    const items = (this.unwrap(res, "listing refunds") ?? []).map((r: any) => ({
      ...toCamel<Refund>(r),
      bookingId: r.payment.booking_id,
      bookingCode: r.payment.booking.code,
    }));
    return { items, total: res.count ?? 0 };
  }
}

export class SupabaseLedgerRepository
  extends SupabaseRepository
  implements ILedgerRepository
{
  async add(e: Omit<LedgerEntry, "id" | "createdAt">) {
    return toCamel<LedgerEntry>(
      this.unwrap(
        await this.db
          .from("earnings_ledger")
          .insert(toSnake(e))
          .select("*")
          .single(),
        "writing ledger",
      ),
    );
  }
  async balance(proId: string) {
    const rows = this.unwrap(
      await this.db.rpc("pro_balance", { p_pro_id: proId }),
      "loading balance",
    ) as any[] | null;
    const r = rows?.[0] ?? { available_cents: 0, pending_cents: 0 };
    return {
      availableCents: Number(r.available_cents),
      pendingCents: Number(r.pending_cents),
    };
  }
  async list(proId: string, q: PageQuery) {
    const res = await this.db
      .from("earnings_ledger")
      .select("*", { count: "exact" })
      .eq("pro_id", proId)
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    return {
      items: this.many<LedgerEntry>(this.unwrap(res, "listing ledger")),
      total: res.count ?? 0,
    };
  }
  async sumSince(proId: string, since: Date, kinds: LedgerEntry["kind"][]) {
    const rows =
      this.unwrap(
        await this.db
          .from("earnings_ledger")
          .select("amount_cents")
          .eq("pro_id", proId)
          .in("kind", kinds)
          .gte("created_at", since.toISOString()),
        "summing ledger",
      ) ?? [];
    return (rows as { amount_cents: number }[]).reduce(
      (s, r) => s + r.amount_cents,
      0,
    );
  }
  async hasEntryForBooking(bookingId: string, kind: LedgerEntry["kind"]) {
    const res = await this.db
      .from("earnings_ledger")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", bookingId)
      .eq("kind", kind);
    this.unwrap(res, "checking ledger");
    return (res.count ?? 0) > 0;
  }
  async listSince(proId: string, since: Date) {
    return this.many<LedgerEntry>(
      this.unwrap(
        await this.db
          .from("earnings_ledger")
          .select("*")
          .eq("pro_id", proId)
          .gte("created_at", since.toISOString())
          .order("created_at"),
        "listing ledger",
      ),
    );
  }
  async listForBooking(proId: string, bookingId: string) {
    return this.many<LedgerEntry>(
      this.unwrap(
        await this.db
          .from("earnings_ledger")
          .select("*")
          .eq("pro_id", proId)
          .eq("booking_id", bookingId)
          .order("created_at"),
        "listing job earnings",
      ),
    );
  }
  async createPayout(
    p: Omit<Payout, "id" | "createdAt" | "providerRef" | "approvedBy">,
  ) {
    return toCamel<Payout>(
      this.unwrap(
        await this.db.from("payouts").insert(toSnake(p)).select("*").single(),
        "creating payout",
      ),
    );
  }
  /** Cash-out in one database transaction (balance check + payout + ledger row). Null when the balance is too low. */
  async requestPayout(p: {
    proId: string;
    amountCents: number;
    status: "requested" | "on_hold";
    method: string;
    accountSnapshot: Record<string, unknown>;
    holdReason: string | null;
  }) {
    const rows = this.unwrap(
      await this.db.rpc("request_payout", {
        p_pro_id: p.proId,
        p_amount: p.amountCents,
        p_status: p.status,
        p_method: p.method,
        p_snapshot: p.accountSnapshot,
        p_hold_reason: p.holdReason,
      }),
      "requesting payout",
    ) as unknown[] | null;
    return rows && rows.length > 0 ? toCamel<Payout>(rows[0] as never) : null;
  }
  /** Marks a pending payout as taken by this admin. Null if someone else already took it. */
  async claimPayout(id: string, adminId: string) {
    const rows = this.unwrap(
      await this.db.rpc("claim_payout", {
        p_payout_id: id,
        p_approved_by: adminId,
      }),
      "claiming payout",
    ) as unknown[] | null;
    return rows && rows.length > 0 ? toCamel<Payout>(rows[0] as never) : null;
  }
  async findPayout(id: string) {
    return (
      toCamel<Payout>(
        this.maybe(
          await this.db.from("payouts").select("*").eq("id", id).maybeSingle(),
          "loading payout",
        ),
      ) ?? null
    );
  }
  async updatePayout(id: string, patch: Partial<Payout>) {
    return toCamel<Payout>(
      this.unwrap(
        await this.db
          .from("payouts")
          .update(toSnake(patch))
          .eq("id", id)
          .select("*")
          .single(),
        "updating payout",
      ),
    );
  }
  async listPayouts(q: PageQuery & { proId?: string; status?: string }) {
    let query = this.db
      .from("payouts")
      .select("*, pro:profiles!payouts_pro_id_fkey(full_name)", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.proId) query = query.eq("pro_id", q.proId);
    if (q.status) query = query.eq("status", q.status);
    const res = await query;
    return {
      items: (this.unwrap(res, "listing payouts") ?? []).map((r: any) => ({
        ...toCamel<Payout>(r),
        proName: r.pro?.full_name ?? null,
      })),
      total: res.count ?? 0,
    };
  }
}

export class SupabasePromoRepository
  extends SupabaseRepository
  implements IPromoRepository
{
  async findByCode(code: string) {
    return (
      toCamel<Promo>(
        this.maybe(
          await this.db
            .from("promos")
            .select("*")
            .eq("code", code)
            .maybeSingle(),
          "loading promo",
        ),
      ) ?? null
    );
  }
  async findById(id: string) {
    return (
      toCamel<Promo>(
        this.maybe(
          await this.db.from("promos").select("*").eq("id", id).maybeSingle(),
          "loading promo",
        ),
      ) ?? null
    );
  }
  async list(q: PageQuery) {
    const res = await this.db
      .from("promos")
      .select("*, promo_redemptions(count)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    return {
      items: (this.unwrap(res, "listing promos") ?? []).map((r: any) => ({
        ...toCamel<Promo>(r),
        redemptions: r.promo_redemptions?.[0]?.count ?? 0,
      })),
      total: res.count ?? 0,
    };
  }
  async create(
    p: Omit<Promo, "id" | "createdAt" | "isActive">,
    createdBy: string,
  ) {
    return toCamel<Promo>(
      this.unwrap(
        await this.db
          .from("promos")
          .insert({ ...toSnake(p), created_by: createdBy })
          .select("*")
          .single(),
        "creating promo",
      ),
    );
  }
  async setActive(id: string, isActive: boolean) {
    this.unwrap(
      await this.db.from("promos").update({ is_active: isActive }).eq("id", id),
      "updating promo",
    );
  }
  async countRedemptions(promoId: string, userId?: string) {
    let q = this.db
      .from("promo_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("promo_id", promoId);
    if (userId) q = q.eq("user_id", userId);
    const res = await q;
    this.unwrap(res, "counting redemptions");
    return res.count ?? 0;
  }
  async redeem(r: {
    promoId: string;
    userId: string;
    bookingId: string;
    discountCents: number;
  }): Promise<boolean> {
    // The limits are checked inside the database, in the same transaction as the insert.
    return Boolean(
      this.unwrap(
        await this.db.rpc("redeem_promo", {
          p_promo_id: r.promoId,
          p_user_id: r.userId,
          p_booking_id: r.bookingId,
          p_discount_cents: r.discountCents,
        }),
        "redeeming promo",
      ),
    );
  }
  async releaseRedemption(bookingId: string) {
    this.unwrap(
      await this.db
        .from("promo_redemptions")
        .delete()
        .eq("booking_id", bookingId),
      "releasing promo",
    );
  }
  async listActiveCredits(userId: string, now: Date) {
    const rows =
      this.unwrap(
        await this.db
          .from("wallet_credits")
          .select("*")
          .eq("user_id", userId)
          .or(`expires_at.is.null,expires_at.gt.${now.toISOString()}`)
          .order("expires_at", { ascending: true, nullsFirst: false }),
        "listing credits",
      ) ?? [];
    return this.many<Credit>(rows).filter(
      (c) => c.consumedCents < c.amountCents,
    );
  }
  async addCredit(c: {
    userId: string;
    amountCents: number;
    reason: string;
    createdBy: string | null;
    expiresAt: string | null;
  }) {
    return toCamel<Credit>(
      this.unwrap(
        await this.db
          .from("wallet_credits")
          .insert(toSnake(c))
          .select("*")
          .single(),
        "adding credit",
      ),
    );
  }
  /** Spends `cents` of a credit in one statement. False when that much isn't left (spent by another booking first). */
  async consumeCredit(id: string, userId: string, cents: number) {
    return Boolean(
      this.unwrap(
        await this.db.rpc("consume_credit", {
          p_credit_id: id,
          p_user_id: userId,
          p_cents: cents,
        }),
        "consuming credit",
      ),
    );
  }
  async listAvailable(now: Date) {
    const iso = now.toISOString();
    return this.many<Promo>(
      this.unwrap(
        await this.db
          .from("promos")
          .select("*")
          .eq("is_active", true)
          .lte("starts_at", iso)
          .or(`ends_at.is.null,ends_at.gt.${iso}`)
          .order("created_at", { ascending: false })
          .limit(20),
        "listing promos",
      ),
    );
  }
}

export class SupabaseDueRepository
  extends SupabaseRepository
  implements IDueRepository
{
  async add(e: Omit<DueEntry, "id" | "createdAt">) {
    return toCamel<DueEntry>(
      this.unwrap(
        await this.db.from("pro_due_ledger").insert(toSnake(e)).select("*").single(),
        "writing cash due",
      ),
    );
  }
  async list(proId: string) {
    return this.many<DueEntry>(
      this.unwrap(
        await this.db
          .from("pro_due_ledger")
          .select("*")
          .eq("pro_id", proId)
          .order("created_at")
          .order("id"),
        "listing cash due",
      ),
    );
  }
  async totals(since: Date) {
    const rows = this.many<{
      kind: string;
      amountCents: number;
      createdAt: string;
    }>(
      this.unwrap(
        await this.db
          .from("pro_due_ledger")
          .select("kind, amount_cents, created_at"),
        "summing cash due",
      ),
    );
    const t = { owedCents: 0, collectedCents: 0 };
    for (const e of rows) {
      t.owedCents += e.amountCents;
      if (e.kind !== "cash_job" && e.amountCents < 0 && new Date(e.createdAt) >= since)
        t.collectedCents -= e.amountCents;
    }
    return t;
  }
  async listOwing() {
    const rows = this.unwrap(
      await this.db
        .from("pro_due_ledger")
        .select("pro_id, kind, amount_cents, created_at"),
      "listing pros who owe",
    ) as {
      pro_id: string;
      kind: string;
      amount_cents: number;
      created_at: string;
    }[];
    const by = new Map<
      string,
      { owedCents: number; cashJobs: number; oldestAt: string | null }
    >();
    for (const r of rows ?? []) {
      const a = by.get(r.pro_id) ?? { owedCents: 0, cashJobs: 0, oldestAt: null };
      a.owedCents += r.amount_cents;
      if (r.kind === "cash_job") {
        a.cashJobs += 1;
        if (!a.oldestAt || r.created_at < a.oldestAt) a.oldestAt = r.created_at;
      }
      by.set(r.pro_id, a);
    }
    const owing = [...by.entries()].filter(([, a]) => a.owedCents > 0);
    if (!owing.length) return [];
    const profiles = this.unwrap(
      await this.db
        .from("profiles")
        .select("id, full_name, phone")
        .in(
          "id",
          owing.map(([id]) => id),
        ),
      "loading pro names",
    ) as { id: string; full_name: string | null; phone: string | null }[];
    const names = new Map((profiles ?? []).map((p) => [p.id, p]));
    return owing
      .map(([proId, a]) => ({
        proId,
        proName: names.get(proId)?.full_name ?? null,
        phone: names.get(proId)?.phone ?? null,
        ...a,
      }))
      .sort((x, y) => y.owedCents - x.owedCents);
  }
  async hasCashJobEntry(bookingId: string) {
    const res = await this.db
      .from("pro_due_ledger")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", bookingId)
      .eq("kind", "cash_job");
    this.unwrap(res, "checking cash due");
    return (res.count ?? 0) > 0;
  }
  async createPayment(p: Omit<DuePayment, "id" | "createdAt">) {
    return toCamel<DuePayment>(
      this.unwrap(
        await this.db.from("due_payments").insert(toSnake(p)).select("*").single(),
        "creating due payment",
      ),
    );
  }
  async updatePayment(
    id: string,
    patch: Partial<Pick<DuePayment, "status" | "providerRef" | "providerPaymentId" | "checkoutUrl">>,
  ) {
    return toCamel<DuePayment>(
      this.unwrap(
        await this.db
          .from("due_payments")
          .update(toSnake(patch))
          .eq("id", id)
          .select("*")
          .single(),
        "updating due payment",
      ),
    );
  }
  async findPaymentByProviderRef(provider: string, providerRef: string) {
    const row = this.maybe(
      await this.db
        .from("due_payments")
        .select("*")
        .eq("provider", provider)
        .eq("provider_ref", providerRef)
        .maybeSingle(),
      "finding due payment",
    );
    return row ? toCamel<DuePayment>(row) : null;
  }
  async findPendingPayment(proId: string) {
    const row = this.maybe(
      await this.db
        .from("due_payments")
        .select("*")
        .eq("pro_id", proId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      "finding due payment",
    );
    return row ? toCamel<DuePayment>(row) : null;
  }
}
