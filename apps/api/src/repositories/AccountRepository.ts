import type { IChatReadRepository } from "./interfaces";
import type {
  IDeviceRepository,
  IEmergencyContactRepository,
  IFavoriteRepository,
  IPaymentMethodRepository,
  IReferralRepository,
  ISupportRepository,
} from "./interfaces";
import type {
  Device,
  EmergencyContact,
  Referral,
  SavedPaymentMethod,
  SupportMessage,
} from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

/** H5 · Save as favorite, I3 · Favorite pros. */
export class SupabaseFavoriteRepository
  extends SupabaseRepository
  implements IFavoriteRepository
{
  async listProIds(customerId: string) {
    return (
      this.unwrap(
        await this.db
          .from("favorite_pros")
          .select("pro_id")
          .eq("customer_id", customerId)
          .order("created_at", { ascending: false }),
        "listing favorites",
      ) ?? []
    ).map((r: any) => r.pro_id as string);
  }
  async add(customerId: string, proId: string) {
    this.unwrap(
      await this.db
        .from("favorite_pros")
        .upsert({ customer_id: customerId, pro_id: proId }),
      "saving favorite",
    );
  }
  async remove(customerId: string, proId: string) {
    this.unwrap(
      await this.db
        .from("favorite_pros")
        .delete()
        .eq("customer_id", customerId)
        .eq("pro_id", proId),
      "removing favorite",
    );
  }
}

/** H7 / P7m · Emergency contacts. */
export class SupabaseEmergencyContactRepository
  extends SupabaseRepository
  implements IEmergencyContactRepository
{
  async list(userId: string) {
    return this.many<EmergencyContact>(
      this.unwrap(
        await this.db
          .from("emergency_contacts")
          .select("*")
          .eq("user_id", userId)
          .order("created_at"),
        "listing contacts",
      ),
    );
  }
  async create(c: Omit<EmergencyContact, "id" | "createdAt">) {
    return toCamel<EmergencyContact>(
      this.unwrap(
        await this.db
          .from("emergency_contacts")
          .insert(toSnake(c))
          .select("*")
          .single(),
        "saving contact",
      ),
    );
  }
  async delete(userId: string, id: string) {
    this.unwrap(
      await this.db
        .from("emergency_contacts")
        .delete()
        .eq("user_id", userId)
        .eq("id", id),
      "removing contact",
    );
  }
}

/** I14b · Trusted devices. */
export class SupabaseDeviceRepository
  extends SupabaseRepository
  implements IDeviceRepository
{
  async touch(d: Omit<Device, "id" | "createdAt" | "lastActiveAt">) {
    const row = { ...toSnake(d), last_active_at: new Date().toISOString() };
    return toCamel<Device>(
      this.unwrap(
        await this.db
          .from("user_devices")
          .upsert(row, { onConflict: "user_id,session_id" })
          .select("*")
          .single(),
        "saving device",
      ),
    );
  }
  async list(userId: string) {
    return this.many<Device>(
      this.unwrap(
        await this.db
          .from("user_devices")
          .select("*")
          .eq("user_id", userId)
          .order("last_active_at", { ascending: false }),
        "listing devices",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<Device>(
        this.maybe(
          await this.db
            .from("user_devices")
            .select("*")
            .eq("id", id)
            .maybeSingle(),
          "loading device",
        ),
      ) ?? null
    );
  }
  async delete(id: string) {
    this.unwrap(
      await this.db.from("user_devices").delete().eq("id", id),
      "removing device",
    );
  }
  async deleteAllExcept(userId: string, keepId: string | null) {
    let q = this.db.from("user_devices").delete().eq("user_id", userId);
    if (keepId) q = q.neq("id", keepId);
    this.unwrap(await q, "removing devices");
  }
}

/** I4 / I10 · Saved payment methods (display details + gateway token only). */
export class SupabasePaymentMethodRepository
  extends SupabaseRepository
  implements IPaymentMethodRepository
{
  async list(userId: string) {
    return this.many<SavedPaymentMethod>(
      this.unwrap(
        await this.db
          .from("payment_methods")
          .select("*")
          .eq("user_id", userId)
          .order("is_default", { ascending: false })
          .order("created_at"),
        "listing payment methods",
      ),
    );
  }
  async findById(id: string) {
    return (
      toCamel<SavedPaymentMethod>(
        this.maybe(
          await this.db
            .from("payment_methods")
            .select("*")
            .eq("id", id)
            .maybeSingle(),
          "loading payment method",
        ),
      ) ?? null
    );
  }
  async create(m: Omit<SavedPaymentMethod, "id" | "createdAt">) {
    return toCamel<SavedPaymentMethod>(
      this.unwrap(
        await this.db
          .from("payment_methods")
          .insert(toSnake(m))
          .select("*")
          .single(),
        "saving payment method",
      ),
    );
  }
  async delete(id: string) {
    this.unwrap(
      await this.db.from("payment_methods").delete().eq("id", id),
      "removing payment method",
    );
  }
  async clearDefault(userId: string) {
    this.unwrap(
      await this.db
        .from("payment_methods")
        .update({ is_default: false })
        .eq("user_id", userId),
      "updating payment methods",
    );
  }
  async setDefault(id: string) {
    this.unwrap(
      await this.db
        .from("payment_methods")
        .update({ is_default: true })
        .eq("id", id),
      "updating payment method",
    );
  }
}

/** I7 · Refer & earn. */
export class SupabaseReferralRepository
  extends SupabaseRepository
  implements IReferralRepository
{
  async findByReferee(refereeId: string) {
    return (
      toCamel<Referral>(
        this.maybe(
          await this.db
            .from("referrals")
            .select("*")
            .eq("referee_id", refereeId)
            .maybeSingle(),
          "loading referral",
        ),
      ) ?? null
    );
  }
  async listByReferrer(referrerId: string) {
    const rows =
      this.unwrap(
        await this.db
          .from("referrals")
          .select("*, referee:profiles!referrals_referee_id_fkey(full_name)")
          .eq("referrer_id", referrerId)
          .order("created_at", { ascending: false }),
        "listing referrals",
      ) ?? [];
    return (rows as any[]).map((r) => ({
      ...toCamel<Referral>(r),
      refereeName: r.referee?.full_name ?? null,
    }));
  }
  async create(r: Omit<Referral, "id" | "createdAt" | "rewardedAt">) {
    return toCamel<Referral>(
      this.unwrap(
        await this.db.from("referrals").insert(toSnake(r)).select("*").single(),
        "saving referral",
      ),
    );
  }
  async markRewarded(id: string) {
    this.unwrap(
      await this.db
        .from("referrals")
        .update({ rewarded_at: new Date().toISOString() })
        .eq("id", id),
      "rewarding referral",
    );
  }
}

/** I6 / P7j · Support chat thread (one per user). */
export class SupabaseSupportRepository
  extends SupabaseRepository
  implements ISupportRepository
{
  async list(userId: string, limit: number) {
    return this.many<SupportMessage>(
      this.unwrap(
        await this.db
          .from("support_messages")
          .select("*")
          .eq("user_id", userId)
          .order("created_at")
          .limit(limit),
        "listing support chat",
      ),
    );
  }
  async latestPerUser(limit: number) {
    const rows = this.many<SupportMessage>(
      this.unwrap(
        await this.db
          .from("support_messages")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1000),
        "listing support threads",
      ),
    );
    const seen = new Set<string>();
    return rows
      .filter((m) => (seen.has(m.userId) ? false : (seen.add(m.userId), true)))
      .slice(0, limit);
  }
  async create(m: Omit<SupportMessage, "id" | "createdAt">) {
    return toCamel<SupportMessage>(
      this.unwrap(
        await this.db
          .from("support_messages")
          .insert(toSnake(m))
          .select("*")
          .single(),
        "sending support message",
      ),
    );
  }
}

/** Inbox unread tracking: last time a user opened a chat thread. */
export class SupabaseChatReadRepository
  extends SupabaseRepository
  implements IChatReadRepository
{
  async list(userId: string) {
    const rows = this.unwrap(
      await this.db
        .from("chat_reads")
        .select("thread, read_at")
        .eq("user_id", userId),
      "listing chat reads",
    ) as { thread: string; read_at: string }[] | null;
    return Object.fromEntries((rows ?? []).map((r) => [r.thread, r.read_at]));
  }
  async mark(userId: string, thread: string) {
    this.unwrap(
      await this.db
        .from("chat_reads")
        .upsert(
          { user_id: userId, thread, read_at: new Date().toISOString() },
          { onConflict: "user_id,thread" },
        ),
      "marking chat read",
    );
  }
}
