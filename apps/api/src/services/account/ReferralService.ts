import type { ReferralDTO } from "@bluforce/shared";
import type {
  IBookingRepository,
  IProfileRepository,
  IPromoRepository,
  IReferralRepository,
} from "../../repositories/interfaces";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
} from "../../core/errors";
import type { NotificationService } from "../NotificationService";

/** Refer & earn (I7): every customer gets a code; both sides get credits when the friend's first job is done. */
export class ReferralService {
  constructor(
    private readonly referrals: IReferralRepository,
    private readonly profiles: IProfileRepository,
    private readonly promos: IPromoRepository,
    private readonly bookings: IBookingRepository,
    private readonly notifications: NotificationService,
    private readonly rewardCents = 20_000,
  ) {}

  /** Returns the user's code, creating one like BLU-JUAN the first time. */
  async codeFor(userId: string): Promise<string> {
    const me = assertFound(await this.profiles.findById(userId), "Profile");
    if (me.referralCode) return me.referralCode;
    const base = `BLU-${
      (me.fullName ?? "FRIEND")
        .split(/\s+/)[0]!
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 8) || "FRIEND"
    }`;
    for (let i = 0; i < 20; i++) {
      const code =
        i === 0 ? base : `${base}${Math.floor(10 + Math.random() * 90)}`;
      if (!(await this.profiles.findByReferralCode(code))) {
        await this.profiles.update(userId, { referralCode: code });
        return code;
      }
    }
    throw new ConflictError("Couldn’t create a referral code. Try again.");
  }

  async summary(userId: string): Promise<ReferralDTO> {
    const [code, list] = await Promise.all([
      this.codeFor(userId),
      this.referrals.listByReferrer(userId),
    ]);
    const items = list.map((r) => ({
      id: r.id,
      name: shortName(r.refereeName) ?? "A friend",
      status: (r.rewardedAt
        ? "rewarded"
        : r.refereeId
          ? "joined"
          : "invited") as ReferralDTO["items"][number]["status"],
      amountCents: r.rewardedAt ? this.rewardCents : 0,
    }));
    return {
      code,
      rewardCents: this.rewardCents,
      friendRewardCents: this.rewardCents,
      joined: items.filter((i) => i.status !== "invited").length,
      earnedCents:
        items.filter((i) => i.status === "rewarded").length * this.rewardCents,
      items,
    };
  }

  /** A5 · Profile setup "Referral code (optional)". New customers only, once. */
  async apply(refereeId: string, code: string): Promise<void> {
    const owner = await this.profiles.findByReferralCode(
      code.trim().toUpperCase(),
    );
    if (!owner)
      throw new BusinessRuleError(
        "invalid_referral",
        "That referral code doesn’t exist.",
      );
    if (owner.id === refereeId)
      throw new BusinessRuleError(
        "own_referral",
        "You can’t use your own code.",
      );
    if (await this.referrals.findByReferee(refereeId))
      throw new ConflictError("You already used a referral code.");
    if ((await this.bookings.countForCustomer(refereeId)) > 0)
      throw new BusinessRuleError(
        "not_new_customer",
        "Referral codes are for new customers only.",
      );
    await this.referrals.create({
      referrerId: owner.id,
      refereeId,
      code: owner.referralCode ?? code,
    });
    await this.promos.addCredit({
      userId: refereeId,
      amountCents: this.rewardCents,
      reason: `Welcome credit · code ${owner.referralCode ?? code}`,
      createdBy: null,
      expiresAt: null,
    });
  }

  /** booking.completed → reward the referrer once the friend's first job is done. */
  async rewardIfFirstJob(customerId: string): Promise<void> {
    const r = await this.referrals.findByReferee(customerId);
    if (!r || r.rewardedAt) return;
    await this.referrals.markRewarded(r.id);
    const friend = await this.profiles.findById(customerId);
    await this.promos.addCredit({
      userId: r.referrerId,
      amountCents: this.rewardCents,
      reason: `Referral credit · ${shortName(friend?.fullName ?? null) ?? "a friend"}`,
      createdBy: null,
      expiresAt: null,
    });
    await this.notifications.notify(
      r.referrerId,
      "credit_added",
      { amount: this.rewardCents },
      {},
    );
  }
}
const shortName = (n: string | null) => {
  if (!n) return null;
  const [f, l] = n.trim().split(/\s+/);
  return l ? `${f} ${l[0]}.` : (f ?? null);
};
