import type { IAuditRepository } from "../repositories/interfaces";
import type { Logger } from "../core/logger";

/** Every admin action is written here (W11 · Audit log). Failures are logged, never thrown at the caller. */
export class AuditService {
  constructor(
    private readonly repo: IAuditRepository,
    private readonly log?: Logger,
  ) {}
  async record(
    actorId: string | null,
    action: string,
    entity: string,
    entityId: string | null,
    meta: Record<string, unknown> = {},
  ): Promise<void> {
    try {
      await this.repo.record({ actorId, action, entity, entityId, meta });
    } catch (err) {
      this.log?.error({ err, action }, "audit write failed");
    }
  }
}
