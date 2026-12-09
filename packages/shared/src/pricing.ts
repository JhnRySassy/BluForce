import { Money } from "./money";

export type PromoRule =
  | { kind: "fixed"; valueCents: number; minSpendCents?: number }
  | { kind: "percent"; valueBps: number; maxDiscountCents?: number; minSpendCents?: number };

export interface PriceInput {
  /** Unit price of the service from the pro's rate or the catalog base price. */
  unitPriceCents: number;
  quantity: number;
  serviceFeeCents: number;
  platformFeeBps: number;
  promo?: PromoRule | null;
  creditsCents?: number;
}

export interface PriceBreakdown {
  jobPriceCents: number;
  serviceFeeCents: number;
  discountCents: number;
  creditsAppliedCents: number;
  totalCents: number;
  platformFeeCents: number;
  proEarningsCents: number;
}

/**
 * Pricing rules from the design: the pro earns 85% of the job price; the platform keeps 15% plus the service fee.
 * Promos and credits are funded by BLUFORCE, so they never change a pro's earnings.
 */
export class PricingCalculator {
  quote(input: PriceInput): PriceBreakdown {
    const job = Money.ofCents(input.unitPriceCents).times(Math.max(1, input.quantity));
    const fee = Money.ofCents(input.serviceFeeCents);
    const gross = job.add(fee);
    const discount = this.discountFor(input.promo ?? null, job).min(gross);
    const afterPromo = gross.subtract(discount);
    const credits = Money.ofCents(input.creditsCents ?? 0).min(afterPromo).max(Money.zero());
    const platformFee = job.percent(input.platformFeeBps);
    return {
      jobPriceCents: job.cents,
      serviceFeeCents: fee.cents,
      discountCents: discount.cents,
      creditsAppliedCents: credits.cents,
      totalCents: afterPromo.subtract(credits).cents,
      platformFeeCents: platformFee.cents,
      proEarningsCents: job.subtract(platformFee).cents,
    };
  }

  /** Earnings split for an approved extra-work quote (P4g). */
  splitExtraWork(amountCents: number, platformFeeBps: number): { platformFeeCents: number; proEarningsCents: number } {
    const amount = Money.ofCents(amountCents);
    const fee = amount.percent(platformFeeBps);
    return { platformFeeCents: fee.cents, proEarningsCents: amount.subtract(fee).cents };
  }

  private discountFor(promo: PromoRule | null, job: Money): Money {
    if (!promo) return Money.zero();
    if (promo.minSpendCents && job.cents < promo.minSpendCents) return Money.zero();
    if (promo.kind === "fixed") return Money.ofCents(promo.valueCents);
    const pct = job.percent(promo.valueBps);
    return promo.maxDiscountCents ? pct.min(Money.ofCents(promo.maxDiscountCents)) : pct;
  }
}

export const pricing = new PricingCalculator();
