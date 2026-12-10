import type { DeviceDTO } from "@bluforce/shared";
import type {
  IDeviceRepository,
  IProfileRepository,
} from "../../repositories/interfaces";
import {
  assertFound,
  BusinessRuleError,
  ForbiddenError,
} from "../../core/errors";

/** Trusted devices (I14b): one row per signed-in session, so a single phone can be signed out. */
export class DeviceService {
  constructor(
    private readonly devices: IDeviceRepository,
    private readonly profiles: IProfileRepository,
  ) {}

  async register(
    userId: string,
    sessionId: string | null,
    input: { name: string; platform: string; location?: string },
  ): Promise<DeviceDTO> {
    const d = await this.devices.touch({
      userId,
      sessionId,
      name: input.name,
      platform: input.platform,
      location: input.location ?? null,
    });
    return {
      id: d.id,
      name: d.name,
      platform: d.platform,
      location: d.location,
      lastActiveAt: d.lastActiveAt,
      current: true,
    };
  }

  async list(userId: string, sessionId: string | null): Promise<DeviceDTO[]> {
    return (await this.devices.list(userId)).map((d) => ({
      id: d.id,
      name: d.name,
      platform: d.platform,
      location: d.location,
      lastActiveAt: d.lastActiveAt,
      current: Boolean(sessionId && d.sessionId === sessionId),
    }));
  }

  async signOut(
    userId: string,
    sessionId: string | null,
    deviceId: string,
  ): Promise<void> {
    const d = assertFound(await this.devices.findById(deviceId), "Device");
    if (d.userId !== userId)
      throw new ForbiddenError("That device belongs to someone else.");
    if (sessionId && d.sessionId === sessionId)
      throw new BusinessRuleError(
        "current_device",
        "Use Log out to sign out of this phone.",
      );
    if (d.sessionId) await this.profiles.revokeSession(userId, d.sessionId);
    await this.devices.delete(d.id);
  }

  /** "Sign out of all other devices": keep only the current session. */
  async signOutOthers(userId: string, sessionId: string | null): Promise<void> {
    const all = await this.devices.list(userId);
    const current =
      all.find((d) => sessionId && d.sessionId === sessionId) ?? null;
    for (const d of all)
      if (d.id !== current?.id && d.sessionId)
        await this.profiles.revokeSession(userId, d.sessionId);
    await this.devices.deleteAllExcept(userId, current?.id ?? null);
  }
}
