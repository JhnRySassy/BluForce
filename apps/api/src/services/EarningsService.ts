import type { EarningsDTO, PayoutDTO } from "@bluforce/shared";
import type { IDisputeRepository, ILedgerRepository, IProRepository } from "../repositories/interfaces";
import { assertFound, BusinessRuleError } from "../core/errors";
import type { Clock } from "../core/clock";
import type { FieldCipher } from "../core/crypto";
import type { NotificationService } from "./NotificationService";
import type { SettingsService } from "./SettingsService";
import type { AuditService } from "./AuditService";
import type { PayoutProvider } from "../providers/payouts/PayoutProvider";

/** Pro earnings (P6), cash out (P6b) and payout approval by finance (W7). */
export class EarningsService {
  constructor(
    private readonly ledger: ILedgerRepository,
    private readonly pros: IProRepository,
    private readonly disputes: IDisputeRepository,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly payoutProvider: PayoutProvider,
    private readonly cipher: FieldCipher,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async summary(proId: string): Promise<EarningsDTO> {
    const now = this.clock.now();
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const week = new Date(today); week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
    const kinds = ["job", "extra_work", "tip"] as const;
    const [bal, todayC, weekC, recent] = await Promise.all([
      this.ledger.balance(proId), this.ledger.sumSince(proId, today, [...kinds]), this.ledger.sumSince(proId, week, [...kinds]), this.ledger.list(proId, { page: 1, pageSize: 20 }),
    ]);
    return {
      availableCents: bal.availableCents, pendingCents: bal.pendingCents, todayCents: todayC, weekCents: weekC,
      jobs: recent.items.filter((e) => e.bookingId).map((e) => ({ bookingId: e.bookingId!, code: e.note ?? "", amountCents: e.amountCents, at: e.createdAt })),
    };
  }

  history(proId: string, page: number, pageSize: number) { return this.ledger.list(proId, { page, pageSize }); }

  async cashOut(proId: string, amountCents: number): Promise<PayoutDTO> {
    const s = await this.settings.get();
    const account = await this.pros.findPayoutAccount(proId);
    if (!account) throw new BusinessRuleError("no_payout_account", "Add a payout account first.");
    if (amountCents < s.minCashOutCents) throw new BusinessRuleError("below_minimum", "That’s below the minimum cash out.");
    const bal = await this.ledger.balance(proId);
    if (amountCents > bal.availableCents) throw new BusinessRuleError("insufficient_balance", "You don’t have that much available yet.");
    const onHold = await this.disputes.hasOpenForPro(proId);
    const payout = await this.ledger.createPayout({
      proId, amountCents, status: onHold ? "on_hold" : "requested", method: account.type,
      accountSnapshot: { type: account.type, accountName: account.accountName, bankName: account.bankName, last4: account.accountLast4 },
      holdReason: onHold ? "Open dispute" : null,
    });
    await this.ledger.add({ proId, bookingId: null, payoutId: payout.id, kind: "payout", amountCents: -amountCents, availableAt: this.clock.now().toISOString(), note: "Cash out" });
    if (onHold) await this.notifications.notify(proId, "payout_on_hold");
    return this.payoutDTO(payout);
  }

  async listPayouts(proId: string, page: number, pageSize: number) {
    const res = await this.ledger.listPayouts({ proId, page, pageSize });
    return { ...res, items: res.items.map((p) => this.payoutDTO(p)) };
  }

  async approvePayout(adminId: string, payoutId: string): Promise<PayoutDTO> {
    const payout = assertFound(await this.ledger.findPayout(payoutId), "Payout");
    if (!["requested", "on_hold"].includes(payout.status)) throw new BusinessRuleError("payout_not_pending", "This payout was already handled.");
    if (await this.disputes.hasOpenForPro(payout.proId)) throw new BusinessRuleError("payout_on_hold", "This pro has an open dispute. Resolve it first.");
    const account = assertFound(await this.pros.findPayoutAccount(payout.proId), "Payout account");
    try {
      const res = await this.payoutProvider.send(payout, { type: account.type, accountName: account.accountName, bankName: account.bankName, accountNumber: this.cipher.decrypt(account.accountNumber) });
      const updated = await this.ledger.updatePayout(payout.id, { status: res.status === "sent" ? "sent" : "approved", providerRef: res.providerRef, approvedBy: adminId });
      if (res.status === "sent") await this.notifications.notify(payout.proId, "payout_sent", { amount: payout.amountCents, method: payout.method === "gcash" ? "GCash" : "bank account" });
      await this.audit.record(adminId, "payout.approve", "payout", payout.id, { amountCents: payout.amountCents });
      return this.payoutDTO(updated);
    } catch (err) {
      await this.ledger.updatePayout(payout.id, { status: "failed" });
      await this.ledger.add({ proId: payout.proId, bookingId: null, payoutId: payout.id, kind: "payout_reversal", amountCents: payout.amountCents, availableAt: this.clock.now().toISOString(), note: "Cash out failed — returned to balance" });
      throw err;
    }
  }

  private payoutDTO(p: { id: string; amountCents: number; status: PayoutDTO["status"]; method: string; createdAt: string }): PayoutDTO {
    return { id: p.id, amountCents: p.amountCents, status: p.status, method: p.method, createdAt: p.createdAt };
  }
}
