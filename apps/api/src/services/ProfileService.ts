import type { ProfileDTO, AddressDTO } from "@bluforce/shared";
import type {
  IAddressRepository,
  INotificationRepository,
  IProfileRepository,
  IProRepository,
} from "../repositories/interfaces";
import { assertFound, BusinessRuleError, ForbiddenError } from "../core/errors";
import type { Address, Profile } from "../domain/records";
import type { Clock } from "../core/clock";
import { PreferenceService } from "./account/PreferenceService";

/** The signed-in user's own account: profile, roles, addresses, devices, deletion. */
export class ProfileService {
  constructor(
    private readonly profiles: IProfileRepository,
    private readonly pros: IProRepository,
    private readonly addresses: IAddressRepository,
    private readonly notifications: INotificationRepository,
    private readonly clock: Clock,
  ) {}

  async getMe(userId: string): Promise<ProfileDTO> {
    const [p, pro, admin] = await Promise.all([
      this.profiles.findById(userId),
      this.pros.findProfile(userId),
      this.profiles.findAdminMember(userId),
    ]);
    return this.toDTO(
      assertFound(p, "Profile"),
      pro?.verificationStatus ?? null,
      admin?.role ?? null,
    );
  }

  async update(
    userId: string,
    patch: {
      fullName?: string;
      phone?: string;
      avatarUrl?: string;
      email?: string;
      activeMode?: "customer" | "pro";
    },
  ): Promise<ProfileDTO> {
    const me = assertFound(await this.profiles.findById(userId), "Profile");
    if (patch.activeMode === "pro" && !me.isPro)
      throw new BusinessRuleError(
        "not_a_pro",
        "Start a BLUFORCE Pro application first.",
      );
    await this.profiles.update(userId, patch);
    return this.getMe(userId);
  }

  /** Choose your role (A4b) or Switch to Pro/Customer later. Becoming a pro starts a draft application. */
  async enableRole(
    userId: string,
    role: "customer" | "pro",
  ): Promise<ProfileDTO> {
    if (role === "pro") {
      if (!(await this.pros.findProfile(userId)))
        await this.pros.createProfile(userId);
      await this.profiles.update(userId, { isPro: true, activeMode: "pro" });
    } else {
      await this.profiles.update(userId, {
        isCustomer: true,
        activeMode: "customer",
      });
    }
    return this.getMe(userId);
  }

  async listAddresses(userId: string): Promise<AddressDTO[]> {
    return (await this.addresses.listByUser(userId)).map(this.addressDTO);
  }
  async addAddress(
    userId: string,
    a: Omit<Address, "id" | "userId" | "isDefault" | "notes"> & {
      notes?: string;
      isDefault?: boolean;
    },
  ): Promise<AddressDTO> {
    const existing = await this.addresses.listByUser(userId);
    const makeDefault = a.isDefault || existing.length === 0;
    if (makeDefault) await this.addresses.clearDefault(userId);
    return this.addressDTO(
      await this.addresses.create({
        ...a,
        userId,
        notes: a.notes ?? null,
        isDefault: makeDefault,
      }),
    );
  }
  async updateAddress(
    userId: string,
    id: string,
    patch: Partial<Address>,
  ): Promise<AddressDTO> {
    await this.ownAddress(userId, id);
    if (patch.isDefault) await this.addresses.clearDefault(userId);
    return this.addressDTO(await this.addresses.update(id, patch));
  }
  async deleteAddress(userId: string, id: string): Promise<void> {
    await this.ownAddress(userId, id);
    await this.addresses.delete(id);
  }

  registerPushToken(userId: string, token: string, platform: string) {
    return this.notifications.addPushToken(userId, token, platform);
  }

  /** Sign out everywhere (I14b): revokes refresh sessions and forgets push tokens. */
  async signOutEverywhere(userId: string): Promise<void> {
    await this.profiles.revokeSessions(userId);
    await this.notifications.removeAllPushTokens(userId);
  }

  /** Delete account (I14c): data is anonymised after 30 days; receipts are kept for tax records. */
  async requestDeletion(userId: string): Promise<void> {
    await this.profiles.update(userId, {
      status: "deletion_requested",
      deletionRequestedAt: this.clock.now().toISOString(),
    });
    await this.signOutEverywhere(userId);
  }

  private async ownAddress(userId: string, id: string): Promise<Address> {
    const a = assertFound(await this.addresses.findById(id), "Address");
    if (a.userId !== userId)
      throw new ForbiddenError("That address belongs to someone else.");
    return a;
  }
  private addressDTO = (a: Address): AddressDTO => ({
    id: a.id,
    label: a.label,
    line1: a.line1,
    city: a.city,
    lat: a.lat,
    lng: a.lng,
    notes: a.notes,
    isDefault: a.isDefault,
  });
  private toDTO(
    p: Profile,
    proStatus: ProfileDTO["proStatus"],
    adminRole: ProfileDTO["adminRole"],
  ): ProfileDTO {
    return {
      id: p.id,
      fullName: p.fullName,
      email: p.email,
      phone: p.phone,
      avatarUrl: p.avatarUrl,
      isCustomer: p.isCustomer,
      isPro: p.isPro,
      activeMode: p.activeMode,
      proStatus,
      adminRole,
      status: p.status,
      referralCode: p.referralCode ?? null,
      createdAt: p.createdAt,
      preferences: PreferenceService.resolve(p.preferences),
    };
  }
}
