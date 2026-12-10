import type { PaymentMethod } from "@bluforce/shared";
import {
  type CheckoutRequest,
  type CheckoutResult,
  PaymentProvider,
  type RefundRequest,
  type RefundResult,
} from "./PaymentProvider";

/** Cash on completion: nothing to charge up front; the pro collects and the ledger records commission owed. */
export class CashPaymentProvider extends PaymentProvider {
  readonly name = "cash";
  supports(method: PaymentMethod): boolean {
    return method === "cash";
  }
  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    return {
      providerRef: `cash_${req.paymentId}`,
      checkoutUrl: null,
      status: "cash_due",
    };
  }
  async refund(req: RefundRequest): Promise<RefundResult> {
    return {
      providerRef: `cash_refund_${req.providerRef}`,
      status: "succeeded",
    };
  }
}

/** Development/testing gateway: every online payment succeeds instantly. Blocked in production by env validation. */
export class MockPaymentProvider extends PaymentProvider {
  readonly name = "mock";
  supports(method: PaymentMethod): boolean {
    return method !== "cash";
  }
  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    return {
      providerRef: `mock_${req.paymentId}`,
      checkoutUrl: null,
      status: "paid",
      providerPaymentId: `mockpay_${req.paymentId}`,
    };
  }
  async refund(req: RefundRequest): Promise<RefundResult> {
    return {
      providerRef: `mock_refund_${req.providerRef}`,
      status: "succeeded",
    };
  }
}
