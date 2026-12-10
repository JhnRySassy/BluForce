import type { MeSummaryDTO } from "@bluforce/shared";
import type {
  IAddressRepository,
  IBookingRepository,
  IFavoriteRepository,
  IPaymentMethodRepository,
  IPromoRepository,
} from "../../repositories/interfaces";
import type { Clock } from "../../core/clock";

/** Me (I3) header numbers: bookings, credits, member tier and row subtitles. */
export class AccountSummaryService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly promos: IPromoRepository,
    private readonly favorites: IFavoriteRepository,
    private readonly addresses: IAddressRepository,
    private readonly methods: IPaymentMethodRepository,
    private readonly clock: Clock,
  ) {}

  static tierFor(bookings: number): MeSummaryDTO["tier"] {
    return bookings >= 10
      ? "Gold member"
      : bookings >= 4
        ? "Silver member"
        : "Member";
  }

  async get(userId: string): Promise<MeSummaryDTO> {
    const [count, credits, favs, addrs, methods] = await Promise.all([
      this.bookings.countForCustomer(userId),
      this.promos.listActiveCredits(userId, this.clock.now()),
      this.favorites.listProIds(userId),
      this.addresses.listByUser(userId),
      this.methods.list(userId),
    ]);
    const def = methods.find((m) => m.isDefault) ?? methods[0];
    return {
      bookings: count,
      creditsCents: credits.reduce(
        (s, c) => s + c.amountCents - c.consumedCents,
        0,
      ),
      tier: AccountSummaryService.tierFor(count),
      favorites: favs.length,
      addresses: addrs.length,
      defaultMethod: methods.length
        ? [...new Set(methods.map((m) => m.label))].join(", ")
        : def
          ? def.label
          : null,
    };
  }
}
