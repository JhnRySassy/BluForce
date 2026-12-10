import { DEFAULT_SETTINGS, type PlatformSettings } from "@bluforce/shared";
import type { ISettingsRepository } from "../repositories/interfaces";
import type { AuditService } from "./AuditService";

/** Marketplace rules with a short in-memory cache. */
export class SettingsService {
  private cache: { value: PlatformSettings; at: number } | null = null;
  constructor(
    private readonly repo: ISettingsRepository,
    private readonly audit: AuditService,
    private readonly ttlMs = 30_000,
  ) {}

  async get(): Promise<PlatformSettings> {
    if (this.cache && Date.now() - this.cache.at < this.ttlMs)
      return this.cache.value;
    const value = {
      ...DEFAULT_SETTINGS,
      ...(await this.repo.getAll()),
    } as PlatformSettings;
    this.cache = { value, at: Date.now() };
    return value;
  }

  async update(
    values: Partial<PlatformSettings>,
    actorId: string,
  ): Promise<PlatformSettings> {
    await this.repo.set(values, actorId);
    this.cache = null;
    await this.audit.record(
      actorId,
      "settings.update",
      "platform_settings",
      null,
      values,
    );
    return this.get();
  }
}
