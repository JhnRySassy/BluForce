import type {
  AddressDTO, ConversationDTO, DeviceDTO, EmergencyContactDTO, MeSummaryDTO, NotificationDTO, Paged, PaymentMethodDTO, PreferencesDTO, ProCardDTO, ProfileDTO,
  PromosDTO, ReferralDTO, SupportMessageDTO, WalletDTO,
} from "@bluforce/shared";
import type { ApiClient } from "@/lib/api";

export type NewPaymentMethod =
  | { type: "gcash" | "paymaya"; mobileNumber: string; makeDefault?: boolean }
  | { type: "card"; providerRef: string; brand: string; last4: string; expMonth: number; expYear: number; makeDefault?: boolean };

/** The signed-in user's account: profile, Me (I3), wallet (I4/I10/I20), referrals (I7), privacy (I13/I14), safety (H7), inbox (I2/I5) and support (I6). */
export class AccountService {
  constructor(private readonly api: ApiClient) {}
  me() { return this.api.get<ProfileDTO>("/me"); }
  update(patch: { fullName?: string; phone?: string; email?: string; avatarUrl?: string }) { return this.api.patch<ProfileDTO>("/me", patch); }
  summary() { return this.api.get<MeSummaryDTO>("/me/summary"); }
  /** Adds Customer or Pro mode to this account and switches to it (A5 role, "Become a pro", P0 "Not now"). */
  enableRole(role: "customer" | "pro") { return this.api.post<ProfileDTO>("/me/roles", { role }); }
  avatarUploadUrl(fileName: string) { return this.api.post<{ path: string; token: string; publicUrl: string }>("/me/avatar/upload-url", { fileName }); }

  preferences() { return this.api.get<PreferencesDTO>("/me/preferences"); }
  setPreferences(patch: Partial<PreferencesDTO>) { return this.api.patch<PreferencesDTO>("/me/preferences", patch); }
  requestExport() { return this.api.post<void>("/me/export"); }
  deleteAccount() { return this.api.delete<{ message: string }>("/me"); }

  referral() { return this.api.get<ReferralDTO>("/me/referral"); }
  applyReferral(code: string) { return this.api.post<void>("/me/referral/apply", { code }); }

  wallet() { return this.api.get<WalletDTO>("/me/wallet"); }
  addPaymentMethod(m: NewPaymentMethod) { return this.api.post<PaymentMethodDTO>("/me/payment-methods", m); }
  removePaymentMethod(id: string) { return this.api.delete<void>(`/me/payment-methods/${id}`); }
  setDefaultMethod(id: string) { return this.api.post<void>(`/me/payment-methods/${id}/default`); }
  promos() { return this.api.get<PromosDTO>("/me/promos"); }
  credits() { return this.api.get<{ totalCents: number }>("/me/credits"); }

  favorites() { return this.api.get<ProCardDTO[]>("/me/favorites"); }
  favoriteIds() { return this.api.get<string[]>("/me/favorites/ids"); }
  setFavorite(proId: string, on: boolean) { return on ? this.api.put<void>(`/me/favorites/${proId}`, {}) : this.api.delete<void>(`/me/favorites/${proId}`); }

  contacts() { return this.api.get<EmergencyContactDTO[]>("/me/emergency-contacts"); }
  addContact(c: { name: string; relation: string; phone: string }) { return this.api.post<EmergencyContactDTO>("/me/emergency-contacts", c); }
  removeContact(id: string) { return this.api.delete<void>(`/me/emergency-contacts/${id}`); }

  devices() { return this.api.get<DeviceDTO[]>("/me/devices"); }
  registerDevice(d: { name: string; platform: "ios" | "android" | "web"; location?: string }) { return this.api.post<DeviceDTO>("/me/devices", d); }
  signOutDevice(id: string) { return this.api.post<void>(`/me/devices/${id}/sign-out`); }
  signOutOthers() { return this.api.post<void>("/me/devices/sign-out-others"); }

  inbox(as: "customer" | "pro") { return this.api.get<{ chats: ConversationDTO[]; support: SupportMessageDTO | null; supportUnread: boolean }>("/me/inbox", { as }); }
  support() { return this.api.get<SupportMessageDTO[]>("/me/support"); }
  sendSupport(body: string) { return this.api.post<SupportMessageDTO[]>("/me/support", { body }); }
  notifications(pageSize = 50) { return this.api.get<Paged<NotificationDTO>>("/me/notifications", { page: 1, pageSize }); }
  markRead(ids?: string[]) { return this.api.post<void>("/me/notifications/read", ids ? { ids } : {}); }

  addresses() { return this.api.get<AddressDTO[]>("/me/addresses"); }
  addAddress(a: { label: string; line1: string; city: string; lat: number; lng: number; notes?: string; isDefault?: boolean }) { return this.api.post<{ address: AddressDTO; covered: boolean; area: string | null }>("/me/addresses", a); }
  updateAddress(id: string, patch: Partial<AddressDTO>) { return this.api.patch<AddressDTO>(`/me/addresses/${id}`, patch); }
  deleteAddress(id: string) { return this.api.delete<void>(`/me/addresses/${id}`); }
}
