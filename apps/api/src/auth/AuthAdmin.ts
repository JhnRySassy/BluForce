import { ExternalServiceError } from "../core/errors";
import type { Db } from "../infra/supabase";

/** Admin operations on Supabase Auth users, behind an interface so services stay testable. */
export interface IAuthAdmin {
  inviteByEmail(email: string, redirectTo: string): Promise<string>;
  ban(userId: string, hours: number): Promise<void>;
  unban(userId: string): Promise<void>;
}

export class SupabaseAuthAdmin implements IAuthAdmin {
  constructor(private readonly db: Db) {}
  async inviteByEmail(email: string, redirectTo: string): Promise<string> {
    const { data, error } = await this.db.auth.admin.inviteUserByEmail(email, {
      redirectTo,
    });
    if (error || !data.user)
      throw new ExternalServiceError("Could not send the invite.", error);
    return data.user.id;
  }
  async ban(userId: string, hours: number): Promise<void> {
    const { error } = await this.db.auth.admin.updateUserById(userId, {
      ban_duration: `${hours}h`,
    });
    if (error)
      throw new ExternalServiceError(
        "Could not deactivate the account.",
        error,
      );
  }
  async unban(userId: string): Promise<void> {
    const { error } = await this.db.auth.admin.updateUserById(userId, {
      ban_duration: "none",
    });
    if (error)
      throw new ExternalServiceError(
        "Could not reactivate the account.",
        error,
      );
  }
}
