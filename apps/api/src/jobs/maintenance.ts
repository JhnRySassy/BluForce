import type {
  IAddressRepository,
  IProfileRepository,
  IProRepository,
} from "../repositories/interfaces";
import type { IAuthAdmin } from "../auth/AuthAdmin";
import type { NotificationService } from "../services/NotificationService";
import type { Clock } from "../core/clock";

/** Daily: remind pros 30, 7 and 1 day(s) before a document expires. */
export class DocumentExpiryJob {
  constructor(
    private readonly pros: IProRepository,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
  ) {}
  async run(): Promise<number> {
    const docs = await this.pros.listExpiringDocuments(30);
    let sent = 0;
    for (const d of docs) {
      const days = Math.ceil(
        (new Date(d.expiresAt!).getTime() - this.clock.now().getTime()) /
          86_400_000,
      );
      if ([30, 7, 1].includes(days)) {
        await this.notifications.notify(d.proId, "document_expiring", {
          document: d.type.replace("_", " "),
          date: d.expiresAt,
        });
        sent++;
      }
    }
    return sent;
  }
}

/** Daily: anonymise accounts 30 days after a deletion request (I14c). Booking history stays for tax records. */
export class AccountDeletionJob {
  constructor(
    private readonly profiles: IProfileRepository,
    private readonly addresses: IAddressRepository,
    private readonly authAdmin: IAuthAdmin,
    private readonly clock: Clock,
  ) {}
  async run(): Promise<number> {
    const due = await this.profiles.listDueDeletions(
      new Date(this.clock.now().getTime() - 30 * 86_400_000),
    );
    for (const p of due) {
      for (const a of await this.addresses.listByUser(p.id))
        await this.addresses.delete(a.id);
      await this.profiles.update(p.id, {
        fullName: "Deleted user",
        email: null,
        phone: null,
        avatarUrl: null,
        status: "deactivated",
      });
      await this.authAdmin.ban(p.id, 24 * 365 * 100);
    }
    return due.length;
  }
}
