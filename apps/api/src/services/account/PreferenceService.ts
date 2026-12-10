import type { PreferencesDTO } from "@bluforce/shared";
import type { IProfileRepository } from "../../repositories/interfaces";
import { assertFound } from "../../core/errors";
import type { Preferences } from "../../domain/records";
import type { NotificationService } from "../NotificationService";

/** Default values every screen reads when the user hasn't changed a setting yet. */
export const DEFAULT_PREFERENCES: PreferencesDTO = {
  language: "en",
  shareLiveLocation: true,
  personalizedOffers: true,
  marketing: false,
  readReceipts: true,
  notifyJobRequests: true,
  notifyMessages: true,
  notifyPayouts: true,
  notifyReminders: true,
  notifyNews: false,
};

/** Language & region (I13), Privacy toggles (I14), Pro notification settings (P7i) and "Download my data". */
export class PreferenceService {
  constructor(
    private readonly profiles: IProfileRepository,
    private readonly notifications: NotificationService,
  ) {}

  static resolve(p: Preferences | undefined | null): PreferencesDTO {
    return { ...DEFAULT_PREFERENCES, ...(p ?? {}) } as PreferencesDTO;
  }

  async get(userId: string): Promise<PreferencesDTO> {
    return PreferenceService.resolve(
      assertFound(await this.profiles.findById(userId), "Profile").preferences,
    );
  }

  async update(
    userId: string,
    patch: Partial<PreferencesDTO>,
  ): Promise<PreferencesDTO> {
    const current = await this.get(userId);
    const next = { ...current, ...patch };
    await this.profiles.update(userId, { preferences: next });
    return next;
  }

  /** We email a copy of the account's data; the export itself is assembled by support tooling. */
  async requestDataExport(userId: string): Promise<void> {
    await this.notifications.notify(userId, "data_export_requested");
  }
}
