import type { PaymentMethod } from "@bluforce/shared";

export interface CheckoutRequest {
  paymentId: string;
  bookingCode: string;
  amountCents: number;
  method: PaymentMethod;
  description: string;
  customer: { name: string | null; email: string | null; phone: string | null };
  successUrl: string;
  cancelUrl: string;
}
export interface CheckoutResult {
  providerRef: string;
  checkoutUrl: string | null;
  status: "pending" | "paid" | "cash_due";
  providerPaymentId?: string;
}
export interface RefundRequest {
  providerRef: string;
  providerPaymentId: string | null;
  amountCents: number;
  reason: string;
}
export interface RefundResult {
  providerRef: string;
  status: "succeeded" | "pending";
}
export type WebhookEvent =
  | {
      type: "payment.paid";
      providerRef: string;
      providerPaymentId: string | null;
      amountCents: number;
    }
  | { type: "payment.failed"; providerRef: string; reason: string }
  | { type: "ignored" };

/** Abstraction every payment gateway implements (Strategy pattern). Services never talk to a gateway directly. */
export abstract class PaymentProvider {
  abstract readonly name: string;
  abstract supports(method: PaymentMethod): boolean;
  abstract createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  abstract refund(req: RefundRequest): Promise<RefundResult>;
  /** Verifies the signature and normalises the gateway's webhook payload. Providers without webhooks keep this default. */
  parseWebhook(
    _rawBody: Buffer,
    _headers: Record<string, string | string[] | undefined>,
  ): WebhookEvent {
    throw new Error(`${this.name} does not receive webhooks`);
  }
}

export class PaymentProviderRegistry {
  constructor(private readonly providers: PaymentProvider[]) {}
  forMethod(method: PaymentMethod): PaymentProvider {
    const p = this.providers.find((x) => x.supports(method));
    if (!p) throw new Error(`No payment provider configured for ${method}`);
    return p;
  }
  byName(name: string): PaymentProvider {
    const p = this.providers.find((x) => x.name === name);
    if (!p) throw new Error(`Unknown payment provider ${name}`);
    return p;
  }
}
