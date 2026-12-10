import type {
  PaymentMethodDTO,
  PaymentMethodInput,
  PromosDTO,
  WalletDTO,
} from "@bluforce/shared";
import type {
  IPaymentMethodRepository,
  IPaymentRepository,
  IPromoRepository,
} from "../../repositories/interfaces";
import { assertFound, ForbiddenError } from "../../core/errors";
import type { Clock } from "../../core/clock";
import type { SavedPaymentMethod } from "../../domain/records";

const METHOD_LABEL: Record<string, string> = {
  gcash: "GCash",
  paymaya: "Maya",
  card: "Card",
  cash: "Cash",
};

/** Wallet & payment (I4), Add payment method (I10) and Promos & credits (I20). */
export class WalletService {
  constructor(
    private readonly methods: IPaymentMethodRepository,
    private readonly payments: IPaymentRepository,
    private readonly promos: IPromoRepository,
    private readonly clock: Clock,
  ) {}

  async wallet(userId: string): Promise<WalletDTO> {
    const [methods, credits, payments] = await Promise.all([
      this.methods.list(userId),
      this.promos.listActiveCredits(userId, this.clock.now()),
      this.payments.listForCustomer(userId, 20),
    ]);
    const creditRows = credits.map((c) => ({
      id: `credit-${c.id}`,
      title: c.reason,
      subtitle: "Credits",
      amountCents: c.amountCents,
      at: c.createdAt,
      method: "credits",
    }));
    const paymentRows = payments.flatMap((p) => {
      const rows = [
        {
          id: p.id,
          title: p.purpose === "tip" ? `Tip · ${p.serviceName}` : p.serviceName,
          subtitle: METHOD_LABEL[p.method] ?? p.method,
          amountCents: -p.amountCents,
          at: p.createdAt,
          method: p.method,
        },
      ];
      if (p.refundedCents > 0)
        rows.push({
          id: `${p.id}-refund`,
          title: `Refund · ${p.serviceName}`,
          subtitle: METHOD_LABEL[p.method] ?? p.method,
          amountCents: p.refundedCents,
          at: p.createdAt,
          method: p.method,
        });
      return rows;
    });
    return {
      creditsCents: credits.reduce(
        (s, c) => s + c.amountCents - c.consumedCents,
        0,
      ),
      methods: methods.map(methodDTO),
      transactions: [...paymentRows, ...creditRows]
        .sort((a, b) => b.at.localeCompare(a.at))
        .slice(0, 20),
    };
  }

  async addMethod(
    userId: string,
    input: PaymentMethodInput,
  ): Promise<PaymentMethodDTO> {
    const existing = await this.methods.list(userId);
    const makeDefault = input.makeDefault || existing.length === 0;
    if (makeDefault) await this.methods.clearDefault(userId);
    const base = { userId, isDefault: makeDefault };
    const m =
      input.type === "card"
        ? await this.methods.create({
            ...base,
            type: "card",
            label: input.brand || "Card",
            brand: input.brand,
            last4: input.last4,
            expMonth: input.expMonth,
            expYear: input.expYear,
            providerRef: input.providerRef,
          })
        : await this.methods.create({
            ...base,
            type: input.type,
            label: METHOD_LABEL[input.type]!,
            brand: null,
            last4: input.mobileNumber.slice(-4),
            expMonth: null,
            expYear: null,
            providerRef: null,
          });
    return methodDTO(m);
  }

  async removeMethod(userId: string, id: string): Promise<void> {
    const m = await this.own(userId, id);
    await this.methods.delete(m.id);
    if (m.isDefault) {
      const next = (await this.methods.list(userId))[0];
      if (next) await this.methods.setDefault(next.id);
    }
  }

  async setDefault(userId: string, id: string): Promise<void> {
    await this.own(userId, id);
    await this.methods.clearDefault(userId);
    await this.methods.setDefault(id);
  }

  async promosFor(userId: string): Promise<PromosDTO> {
    const [promos, credits] = await Promise.all([
      this.promos.listAvailable(this.clock.now()),
      this.promos.listActiveCredits(userId, this.clock.now()),
    ]);
    return {
      promos: promos.map((p) => ({
        id: p.id,
        code: p.code,
        description: p.description,
        kind: p.kind,
        value: p.value,
        endsAt: p.endsAt,
        serviceId: p.serviceId,
      })),
      creditsCents: credits.reduce(
        (s, c) => s + c.amountCents - c.consumedCents,
        0,
      ),
    };
  }

  private async own(userId: string, id: string): Promise<SavedPaymentMethod> {
    const m = assertFound(await this.methods.findById(id), "Payment method");
    if (m.userId !== userId)
      throw new ForbiddenError("That payment method belongs to someone else.");
    return m;
  }
}

export const methodDTO = (m: SavedPaymentMethod): PaymentMethodDTO => ({
  id: m.id,
  type: m.type,
  label: m.label,
  brand: m.brand,
  last4: m.last4,
  expMonth: m.expMonth,
  expYear: m.expYear,
  isDefault: m.isDefault,
});
