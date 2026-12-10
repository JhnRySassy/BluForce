import {
  type PriceBreakdown,
  type PromoRule,
  PricingCalculator,
  type QuoteInput,
} from "@bluforce/shared";
import type {
  IBookingRepository,
  ICatalogRepository,
  IPromoRepository,
  IProRepository,
} from "../repositories/interfaces";
import { assertFound, BusinessRuleError } from "../core/errors";
import type { Clock } from "../core/clock";
import type { Credit, Promo, Service } from "../domain/records";
import type { SettingsService } from "./SettingsService";

export interface Quote {
  service: Service;
  unitPriceCents: number;
  breakdown: PriceBreakdown;
  promo: Promo | null;
  creditsToUse: { credit: Credit; cents: number }[];
}

/** Builds a quote from the catalog/pro rate, promos and wallet credits using the shared PricingCalculator. */
export class PricingService {
  constructor(
    private readonly catalog: ICatalogRepository,
    private readonly pros: IProRepository,
    private readonly promos: IPromoRepository,
    private readonly bookings: IBookingRepository,
    private readonly settings: SettingsService,
    private readonly calculator: PricingCalculator,
    private readonly clock: Clock,
  ) {}

  async quote(customerId: string, input: QuoteInput): Promise<Quote> {
    const service = assertFound(
      await this.catalog.findService(input.serviceId),
      "Service",
    );
    if (!service.isActive)
      throw new BusinessRuleError(
        "service_unavailable",
        "This service isn’t available right now.",
      );
    const unitPriceCents = await this.unitPrice(service, input.proId);
    const settings = await this.settings.get();
    const promo = input.promoCode
      ? await this.validPromo(input.promoCode, customerId, service.id)
      : null;
    const credits = input.useCredits
      ? await this.promos.listActiveCredits(customerId, this.clock.now())
      : [];
    const availableCredits = credits.reduce(
      (s, c) => s + (c.amountCents - c.consumedCents),
      0,
    );

    const breakdown = this.calculator.quote({
      unitPriceCents,
      quantity: input.quantity,
      serviceFeeCents: settings.serviceFeeCents,
      platformFeeBps: settings.platformFeeBps,
      promo: promo ? this.toRule(promo) : null,
      creditsCents: availableCredits,
    });
    let remaining = breakdown.creditsAppliedCents;
    const creditsToUse = credits.flatMap((credit) => {
      if (remaining <= 0) return [];
      const cents = Math.min(
        remaining,
        credit.amountCents - credit.consumedCents,
      );
      remaining -= cents;
      return [{ credit, cents }];
    });
    return { service, unitPriceCents, breakdown, promo, creditsToUse };
  }

  private async unitPrice(service: Service, proId?: string): Promise<number> {
    if (proId) {
      const rate = await this.pros.findRate(proId, service.id);
      if (!rate)
        throw new BusinessRuleError(
          "pro_does_not_offer_service",
          "This pro doesn’t offer that service.",
        );
      return rate.priceCents;
    }
    if (service.basePriceCents === null)
      throw new BusinessRuleError(
        "price_not_set",
        "Pick a pro to see the price for this service.",
      );
    return service.basePriceCents;
  }

  private async validPromo(
    code: string,
    customerId: string,
    serviceId: string,
  ): Promise<Promo> {
    const p = await this.promos.findByCode(code);
    const now = this.clock.now();
    const invalid = (msg: string) =>
      new BusinessRuleError("promo_invalid", msg);
    if (!p || !p.isActive) throw invalid("That promo code isn’t valid.");
    if (new Date(p.startsAt) > now || (p.endsAt && new Date(p.endsAt) < now))
      throw invalid("That promo code has expired.");
    if (p.serviceId && p.serviceId !== serviceId)
      throw invalid("That promo doesn’t apply to this service.");
    if (
      p.maxRedemptions !== null &&
      (await this.promos.countRedemptions(p.id)) >= p.maxRedemptions
    )
      throw invalid("That promo has been fully used.");
    if (
      (await this.promos.countRedemptions(p.id, customerId)) >= p.perUserLimit
    )
      throw invalid("You’ve already used this promo.");
    if (
      p.newCustomersOnly &&
      (
        await this.bookings.list({
          customerId,
          statuses: ["COMPLETED", "PAID"],
          page: 1,
          pageSize: 1,
        })
      ).total > 0
    )
      throw invalid("This promo is for first bookings only.");
    return p;
  }

  private toRule(p: Promo): PromoRule {
    return p.kind === "fixed"
      ? {
          kind: "fixed",
          valueCents: p.value,
          minSpendCents: p.minSpendCents ?? undefined,
        }
      : {
          kind: "percent",
          valueBps: p.value * 100,
          maxDiscountCents: p.maxDiscountCents ?? undefined,
          minSpendCents: p.minSpendCents ?? undefined,
        };
  }
}
