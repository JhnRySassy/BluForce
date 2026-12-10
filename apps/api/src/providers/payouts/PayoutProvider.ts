import type { Payout } from "../../domain/records";

export interface PayoutDestination {
  type: "gcash" | "bank";
  accountName: string;
  bankName: string | null;
  accountNumber: string;
}
export interface PayoutResult {
  status: "sent" | "pending";
  providerRef: string;
}

/** Disbursement abstraction. Swap in an automated gateway (e.g. Xendit/PayMongo payouts) without touching services. */
export abstract class PayoutProvider {
  abstract readonly name: string;
  abstract send(
    payout: Payout,
    destination: PayoutDestination,
  ): Promise<PayoutResult>;
}

/** Finance sends the transfer from the company account and records it here; the API marks the payout as sent. */
export class ManualPayoutProvider extends PayoutProvider {
  readonly name = "manual";
  async send(payout: Payout): Promise<PayoutResult> {
    return { status: "sent", providerRef: `manual_${payout.id}` };
  }
}
