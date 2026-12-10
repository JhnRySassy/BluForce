import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentMethod } from "@bluforce/shared";
import { ExternalServiceError, UnauthorizedError } from "../../core/errors";
import {
  type CheckoutRequest,
  type CheckoutResult,
  PaymentProvider,
  type RefundRequest,
  type RefundResult,
  type WebhookEvent,
} from "./PaymentProvider";

const METHOD_TYPES: Record<Exclude<PaymentMethod, "cash">, string[]> = {
  gcash: ["gcash"],
  card: ["card"],
  paymaya: ["paymaya"],
};

/** PayMongo Checkout Sessions (GCash, Maya, cards) with signed webhooks and refunds. */
export class PayMongoProvider extends PaymentProvider {
  readonly name = "paymongo";
  private readonly base = "https://api.paymongo.com/v1";
  constructor(
    private readonly secretKey: string,
    private readonly webhookSecret: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
  }

  supports(method: PaymentMethod): boolean {
    return method !== "cash";
  }

  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    const body = {
      data: {
        attributes: {
          line_items: [
            {
              name: req.description,
              amount: req.amountCents,
              currency: "PHP",
              quantity: 1,
            },
          ],
          payment_method_types:
            METHOD_TYPES[req.method as Exclude<PaymentMethod, "cash">],
          success_url: `${req.successUrl}?payment=${req.paymentId}`,
          cancel_url: `${req.cancelUrl}?payment=${req.paymentId}`,
          reference_number: req.paymentId,
          description: `BLUFORCE ${req.bookingCode}`,
          send_email_receipt: Boolean(req.customer.email),
          show_description: true,
          billing: req.customer.email
            ? {
                name: req.customer.name ?? undefined,
                email: req.customer.email,
                phone: req.customer.phone ?? undefined,
              }
            : undefined,
          metadata: {
            payment_id: req.paymentId,
            booking_code: req.bookingCode,
          },
        },
      },
    };
    const json = await this.call("/checkout_sessions", body);
    return {
      providerRef: json.data.id,
      checkoutUrl: json.data.attributes.checkout_url,
      status: "pending",
    };
  }

  async refund(req: RefundRequest): Promise<RefundResult> {
    if (!req.providerPaymentId)
      throw new ExternalServiceError(
        "PayMongo payment id missing; cannot refund.",
      );
    const json = await this.call("/refunds", {
      data: {
        attributes: {
          amount: req.amountCents,
          payment_id: req.providerPaymentId,
          reason: "requested_by_customer",
          notes: req.reason.slice(0, 255),
        },
      },
    });
    return {
      providerRef: json.data.id,
      status:
        json.data.attributes.status === "succeeded" ? "succeeded" : "pending",
    };
  }

  override parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): WebhookEvent {
    this.verifySignature(rawBody, String(headers["paymongo-signature"] ?? ""));
    const event = JSON.parse(rawBody.toString("utf8"));
    const type: string = event?.data?.attributes?.type ?? "";
    const resource = event?.data?.attributes?.data;
    if (type === "checkout_session.payment.paid") {
      const pay = resource?.attributes?.payments?.[0];
      return {
        type: "payment.paid",
        providerRef: resource.id,
        providerPaymentId: pay?.id ?? null,
        amountCents: pay?.attributes?.amount ?? 0,
      };
    }
    if (type === "payment.failed") {
      const ref =
        resource?.attributes?.metadata?.checkout_session_id ?? resource?.id;
      return {
        type: "payment.failed",
        providerRef: ref,
        reason:
          resource?.attributes?.last_payment_error?.failed_message ??
          "Payment failed",
      };
    }
    return { type: "ignored" };
  }

  private verifySignature(rawBody: Buffer, header: string): void {
    const parts = Object.fromEntries(
      header.split(",").map((p) => p.split("=") as [string, string]),
    );
    const expected = createHmac("sha256", this.webhookSecret)
      .update(`${parts.t}.${rawBody.toString("utf8")}`)
      .digest("hex");
    const given = parts.li || parts.te || "";
    const ok =
      given.length === expected.length &&
      timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    if (!ok) throw new UnauthorizedError("Invalid PayMongo signature");
    if (parts.t && Math.abs(Date.now() / 1000 - Number(parts.t)) > 300)
      throw new UnauthorizedError("Stale PayMongo webhook");
  }

  private async call(path: string, body: unknown): Promise<any> {
    const res = await this.fetcher(`${this.base}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${this.secretKey}:`).toString("base64")}`,
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok)
      throw new ExternalServiceError("PayMongo request failed.", {
        status: res.status,
        errors: (json as any)?.errors,
      });
    return json;
  }
}
