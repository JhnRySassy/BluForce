import type { IProRepository } from "../repositories/interfaces";
import { addHours, type Clock } from "../core/clock";
import { assertFound } from "../core/errors";
import type { AuditService } from "./AuditService";
import type { NotificationService } from "./NotificationService";

/** Warnings and suspensions (W4, W6). A suspended pro is forced offline and gets no requests (find_candidate_pros filters them). */
export class ProDisciplineService {
  constructor(
    private readonly pros: IProRepository,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async warn(adminId: string, proId: string, note: string): Promise<void> {
    assertFound(await this.pros.findProfile(proId), "Pro");
    await this.pros.incrementStats(proId, { warnings: 1 });
    await this.notifications.notify(proId, "pro_warning", { note });
    await this.audit.record(adminId, "pro.warn", "pro", proId, { note });
  }

  async suspend(
    adminId: string,
    proId: string,
    reason: string,
    days?: number,
  ): Promise<void> {
    assertFound(await this.pros.findProfile(proId), "Pro");
    const until = days
      ? addHours(this.clock.now(), days * 24).toISOString()
      : "9999-12-31T00:00:00Z";
    await this.pros.updateProfile(proId, {
      suspendedUntil: until,
      suspensionReason: reason,
      isOnline: false,
      verificationStatus: "suspended",
    });
    await this.notifications.notify(proId, "pro_suspended", {
      reason: days ? `${reason} (${days} days)` : reason,
    });
    await this.audit.record(adminId, "pro.suspend", "pro", proId, {
      reason,
      days,
    });
  }

  async unsuspend(adminId: string, proId: string): Promise<void> {
    await this.pros.updateProfile(proId, {
      suspendedUntil: null,
      suspensionReason: null,
      verificationStatus: "approved",
    });
    await this.audit.record(adminId, "pro.unsuspend", "pro", proId);
  }
}
