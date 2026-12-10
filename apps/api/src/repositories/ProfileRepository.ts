import type { IProfileRepository } from "./interfaces";
import type {
  AdminMember,
  PageQuery,
  PageResult,
  Profile,
} from "../domain/records";
import { SupabaseRepository, toCamel, toSnake } from "./SupabaseRepository";

export class SupabaseProfileRepository
  extends SupabaseRepository
  implements IProfileRepository
{
  async findById(id: string) {
    return (
      toCamel<Profile>(
        this.maybe(
          await this.db.from("profiles").select("*").eq("id", id).maybeSingle(),
          "loading a profile",
        ),
      ) ?? null
    );
  }
  async findByIds(ids: string[]) {
    if (!ids.length) return [];
    return this.many<Profile>(
      this.unwrap(
        await this.db.from("profiles").select("*").in("id", ids),
        "loading profiles",
      ),
    );
  }
  async update(id: string, patch: Partial<Profile>) {
    return toCamel<Profile>(
      this.unwrap(
        await this.db
          .from("profiles")
          .update(toSnake(patch))
          .eq("id", id)
          .select("*")
          .single(),
        "updating a profile",
      ),
    );
  }
  async list(
    q: PageQuery & { search?: string; role?: "customer" | "pro" },
  ): Promise<PageResult<Profile>> {
    let query = this.db
      .from("profiles")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(...this.range(q));
    if (q.role === "pro") query = query.eq("is_pro", true);
    if (q.role === "customer") query = query.eq("is_customer", true);
    if (q.search)
      query = query.or(
        `full_name.ilike.%${q.search}%,email.ilike.%${q.search}%,phone.ilike.%${q.search}%`,
      );
    const res = await query;
    return {
      items: this.many<Profile>(this.unwrap(res, "listing profiles")),
      total: res.count ?? 0,
    };
  }
  async findAdminMember(userId: string) {
    return (
      toCamel<AdminMember>(
        this.maybe(
          await this.db
            .from("admin_members")
            .select("*")
            .eq("user_id", userId)
            .maybeSingle(),
          "loading admin membership",
        ),
      ) ?? null
    );
  }
  async listAdminMembers() {
    const rows = this.unwrap(
      await this.db
        .from("admin_members")
        .select("*, profile:profiles!admin_members_user_id_fkey(*)")
        .order("created_at"),
      "listing team",
    );
    return (rows ?? []).map((r: any) => ({
      ...toCamel<AdminMember>(r),
      profile: r.profile ? toCamel<Profile>(r.profile) : null,
    }));
  }
  async upsertAdminMember(
    userId: string,
    role: AdminMember["role"],
    invitedBy: string,
  ) {
    this.unwrap(
      await this.db
        .from("admin_members")
        .upsert({ user_id: userId, role, invited_by: invitedBy }),
      "saving team member",
    );
  }
  async removeAdminMember(userId: string) {
    this.unwrap(
      await this.db.from("admin_members").delete().eq("user_id", userId),
      "removing team member",
    );
  }
  async revokeSessions(userId: string) {
    this.unwrap(
      await this.db.rpc("revoke_user_sessions", { p_user_id: userId }),
      "revoking sessions",
    );
  }
  async findByReferralCode(code: string) {
    return (
      toCamel<Profile>(
        this.maybe(
          await this.db
            .from("profiles")
            .select("*")
            .ilike("referral_code", code)
            .maybeSingle(),
          "loading referral code",
        ),
      ) ?? null
    );
  }
  async revokeSession(userId: string, sessionId: string) {
    this.unwrap(
      await this.db.rpc("revoke_user_session", {
        p_user_id: userId,
        p_session_id: sessionId,
      }),
      "signing out device",
    );
  }
  async listDueDeletions(before: Date) {
    return this.many<Profile>(
      this.unwrap(
        await this.db
          .from("profiles")
          .select("*")
          .eq("status", "deletion_requested")
          .lte("deletion_requested_at", before.toISOString()),
        "listing deletions",
      ),
    );
  }
}
