import type { EarningsDTO, JobEarningsDTO, PayoutDTO } from "@bluforce/shared";
import type {
  IBookingRepository,
  ICatalogRepository,
  IDisputeRepository,
  ILedgerRepository,
  IProfileRepository,
  IProRepository,
} from "../repositories/interfaces";
import type { LedgerEntry } from "../domain/records";
import { assertFound, BusinessRuleError } from "../core/errors";
import type { Clock } from "../core/clock";
import type { Logger } from "../core/logger";
import type { FieldCipher } from "../core/crypto";
import type { NotificationService } from "./NotificationService";
import type { SettingsService } from "./SettingsService";
import type { AuditService } from "./AuditService";
import type { PayoutProvider } from "../providers/payouts/PayoutProvider";
import type { DueService } from "./DueService";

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
    private readonly bookings?: IBookingRepository,
    private readonly catalog?: ICatalogRepository,
    private readonly profiles?: IProfileRepository,
    private readonly due?: DueService,
    private readonly log?: Logger,
  ) {}

  async summary(proId: string): Promise<EarningsDTO> {
    const now = this.clock.now();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const week = new Date(today);
    week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
    const kinds = ["job", "extra_work", "tip"] as const;
    const [bal, todayC, weekC, recent] = await Promise.all([
      this.ledger.balance(proId),
      this.ledger.sumSince(proId, today, [...kinds]),
      this.ledger.sumSince(proId, week, [...kinds]),
      this.ledger.list(proId, { page: 1, pageSize: 20 }),
    ]);
    const monthStart = new Date(today);
    monthStart.setDate(1);
    const prevMonth = new Date(monthStart);
    prevMonth.setMonth(prevMonth.getMonth() - 1);
    const [since, account, settings, due] = await Promise.all([
      this.ledger.listSince(proId, prevMonth),
      this.pros.findPayoutAccount(proId),
      this.settings.get(),
      this.due?.summary(proId),
    ]);
    const earn = since.filter((e) =>
      (kinds as readonly string[]).includes(e.kind),
    );
    const sum = (list: LedgerEntry[]) =>
      list.reduce((s, e) => s + e.amountCents, 0);
    const jobsIn = (list: LedgerEntry[]) =>
      new Set(list.filter((e) => e.kind === "job").map((e) => e.bookingId))
        .size;
    const between = (a: Date, b: Date) =>
      earn.filter(
        (e) => new Date(e.createdAt) >= a && new Date(e.createdAt) < b,
      );
    const pct = (cur: number, prev: number) =>
      prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null;
    const day = 86_400_000;
    const tomorrow = new Date(today.getTime() + day);
    const yesterday = new Date(today.getTime() - day);
    const lastWeek = new Date(week.getTime() - 7 * day);
    const todayList = between(today, tomorrow),
      weekList = between(week, tomorrow),
      monthList = between(monthStart, tomorrow);
    const hours = [6, 9, 12, 15, 18];
    const periods: NonNullable<EarningsDTO["periods"]> = {
      today: {
        totalCents: sum(todayList),
        jobs: jobsIn(todayList),
        changePct: pct(sum(todayList), sum(between(yesterday, today))),
        bars: hours.map((h, i) => ({
          label: h === 12 ? "12p" : h < 12 ? `${h}a` : `${h - 12}p`,
          cents: sum(
            todayList.filter((e) => {
              const x = new Date(e.createdAt).getHours();
              return x >= (i === 0 ? 0 : h) && x < (hours[i + 1] ?? 24);
            }),
          ),
        })),
      },
      week: {
        totalCents: sum(weekList),
        jobs: jobsIn(weekList),
        changePct: pct(sum(weekList), sum(between(lastWeek, week))),
        bars: ["M", "T", "W", "T", "F", "S", "S"].map((label, i) => {
          const a = new Date(week.getTime() + i * day);
          return { label, cents: sum(between(a, new Date(a.getTime() + day))) };
        }),
      },
      month: {
        totalCents: sum(monthList),
        jobs: jobsIn(monthList),
        changePct: pct(sum(monthList), sum(between(prevMonth, monthStart))),
        bars: [0, 1, 2, 3].map((w) => {
          const a = new Date(monthStart.getTime() + w * 7 * day);
          const b = w === 3 ? tomorrow : new Date(a.getTime() + 7 * day);
          return { label: `W${w + 1}`, cents: sum(between(a, b)) };
        }),
      },
    };
    const bookingIds = [
      ...new Set(
        recent.items
          .map((e) => e.bookingId)
          .filter((x): x is string => Boolean(x)),
      ),
    ];
    const bookings = this.bookings
      ? (
          await Promise.all(bookingIds.map((id) => this.bookings!.findById(id)))
        ).filter((b): b is NonNullable<typeof b> => Boolean(b))
      : [];
    const services = this.catalog
      ? await this.catalog.listServices({ includeInactive: true })
      : [];
    const customers = this.profiles
      ? await this.profiles.findByIds(bookings.map((b) => b.customerId))
      : [];
    const label = (e: LedgerEntry) => {
      const b = bookings.find((x) => x.id === e.bookingId);
      const svc = b
        ? (services.find((s) => s.id === b.serviceId)?.name ?? "Job")
        : "";
      const cust = b
        ? shortName(
            customers.find((c) => c.id === b.customerId)?.fullName ?? null,
          )
        : null;
      if (e.kind === "payout")
        return {
          title: `Cash out · ${account?.type === "bank" ? "Bank" : "GCash"}`,
          svc,
        };
      if (e.kind === "payout_reversal")
        return { title: "Cash out returned", svc };
      if (e.kind === "tip")
        return { title: `Tip${cust ? ` · ${cust}` : ""}`, svc };
      if (e.kind === "extra_work")
        return { title: `Extra work${cust ? ` · ${cust}` : ""}`, svc };
      if (e.kind === "adjustment")
        return { title: e.note ?? "Adjustment", svc };
      return {
        title: `${svc}${cust ? ` · ${cust}` : ""}${e.cash ? " · Cash" : ""}`,
        svc,
      };
    };
    return {
      availableCents: bal.availableCents,
      pendingCents: bal.pendingCents,
      todayCents: todayC,
      weekCents: weekC,
      jobs: recent.items
        .filter((e) => e.bookingId)
        .map((e) => ({
          bookingId: e.bookingId!,
          code: e.note ?? "",
          amountCents: e.amountCents,
          at: e.createdAt,
        })),
      periods,
      minCashOutCents: settings.minCashOutCents,
      recent: recent.items
        .slice(0, 10)
        .map((e) => ({
          id: String(e.id),
          kind: e.kind,
          title: label(e).title,
          subtitle: e.createdAt,
          amountCents: e.amountCents,
          at: e.createdAt,
          bookingId: e.bookingId,
          cash: !!e.cash,
        })),
      ...(due ? { due } : {}),
      payoutMethod: account
        ? {
            type: account.type,
            last4: account.accountLast4,
            bankName: account.bankName,
          }
        : null,
    };
  }

  /** P6e · Job earnings: price lines, platform fee and what the pro kept for one job. */
  async jobEarnings(proId: string, bookingId: string): Promise<JobEarningsDTO> {
    const b = assertFound(
      this.bookings ? await this.bookings.findById(bookingId) : null,
      "Job",
    );
    if (b.proId !== proId)
      throw new BusinessRuleError("not_your_job", "This job isn’t yours.");
    const [entries, extra, svc, customer, s] = await Promise.all([
      this.ledger.listForBooking(proId, bookingId),
      this.bookings!.listExtraWork(bookingId),
      this.catalog?.findService(b.serviceId) ?? null,
      this.profiles?.findById(b.customerId) ?? null,
      this.settings.get(),
    ]);
    const approved = extra.filter((e) => e.status === "approved");
    const extraTotal = approved.reduce((t, e) => t + e.amountCents, 0);
    const base = b.jobPriceCents - extraTotal;
    const tip = entries
      .filter((e) => e.kind === "tip")
      .reduce((t, e) => t + e.amountCents, 0);
    const paid = entries.some((e) => e.kind === "job");
    const cash = b.paymentMethod === "cash";
    const earned = entries
      .filter((e) => e.kind === "job")
      .reduce((t, e) => t + e.amountCents, 0);
    return {
      bookingId,
      code: b.code,
      serviceName: svc?.name ?? "Job",
      quantity: b.quantity,
      customerName: shortName(customer?.fullName ?? null),
      completedAt: b.completedAt,
      lines: [
        {
          label: `${svc?.name ?? "Job"}${b.quantity > 1 ? ` × ${b.quantity}` : ""}`,
          cents: base,
        },
        ...approved.map((e) => ({
          label: e.description,
          cents: e.amountCents,
        })),
      ],
      jobTotalCents: b.jobPriceCents,
      platformFeeCents: b.platformFeeCents,
      platformFeeBps: s.platformFeeBps,
      tipCents: tip,
      earnedCents: paid ? earned : b.proEarningsCents,
      paid,
      paymentMethod: b.paymentMethod,
      // Cash: the pro holds the customer's cash; what isn't theirs goes back to BLUFORCE as cash due.
      cash: cash
        ? {
            collectedCents: b.totalCents,
            serviceFeeCents: b.serviceFeeCents,
            remitCents: Math.max(0, b.totalCents - (paid ? earned : b.proEarningsCents)),
          }
        : null,
      status: paid
        ? cash
          ? "Kept in cash"
          : "Paid to your balance"
        : b.status === "AWAITING_CONFIRMATION"
          ? "Waiting for customer confirmation"
          : "Pending",
    };
  }

  history(proId: string, page: number, pageSize: number) {
    return this.ledger.list(proId, { page, pageSize });
  }

  async cashOut(proId: string, amountCents: number): Promise<PayoutDTO> {
    const s = await this.settings.get();
    const account = await this.pros.findPayoutAccount(proId);
    if (!account)
      throw new BusinessRuleError(
        "no_payout_account",
        "Add a payout account first.",
      );
    if (amountCents < s.minCashOutCents)
      throw new BusinessRuleError(
        "below_minimum",
        "That’s below the minimum cash out.",
      );
    const bal = await this.ledger.balance(proId);
    if (amountCents > bal.availableCents)
      throw new BusinessRuleError(
        "insufficient_balance",
        "You don’t have that much available yet.",
      );
    const onHold = await this.disputes.hasOpenForPro(proId);
    // The balance is checked again inside the database, together with creating the payout and the
    // ledger row, so two cash-outs sent at the same moment can't both spend the same balance.
    const payout = await this.ledger.requestPayout({
      proId,
      amountCents,
      status: onHold ? "on_hold" : "requested",
      method: account.type,
      accountSnapshot: {
        type: account.type,
        accountName: account.accountName,
        bankName: account.bankName,
        last4: account.accountLast4,
      },
      holdReason: onHold ? "Open dispute" : null,
    });
    if (!payout)
      throw new BusinessRuleError(
        "insufficient_balance",
        "You don’t have that much available yet.",
      );
    if (onHold) await this.notifications.notify(proId, "payout_on_hold");
    return this.payoutDTO(payout);
  }

  async listPayouts(proId: string, page: number, pageSize: number) {
    const res = await this.ledger.listPayouts({ proId, page, pageSize });
    return { ...res, items: res.items.map((p) => this.payoutDTO(p)) };
  }

  async approvePayout(adminId: string, payoutId: string): Promise<PayoutDTO> {
    const payout = assertFound(
      await this.ledger.findPayout(payoutId),
      "Payout",
    );
    if (!["requested", "on_hold"].includes(payout.status))
      throw new BusinessRuleError(
        "payout_not_pending",
        "This payout was already handled.",
      );
    if (await this.disputes.hasOpenForPro(payout.proId))
      throw new BusinessRuleError(
        "payout_on_hold",
        "This pro has an open dispute. Resolve it first.",
      );
    const account = assertFound(
      await this.pros.findPayoutAccount(payout.proId),
      "Payout account",
    );
    // Take the payout first. Only one admin can win this, so it can never be sent twice.
    const claimed = await this.ledger.claimPayout(payout.id, adminId);
    if (!claimed)
      throw new BusinessRuleError(
        "payout_not_pending",
        "This payout was already handled.",
      );
    let res: Awaited<ReturnType<PayoutProvider["send"]>>;
    try {
      res = await this.payoutProvider.send(payout, {
        type: account.type,
        accountName: account.accountName,
        bankName: account.bankName,
        accountNumber: this.cipher.decrypt(account.accountNumber),
      });
    } catch (err) {
      // The provider said no, so nothing was sent: return the money to the pro's balance.
      await this.ledger.updatePayout(payout.id, { status: "failed" });
      await this.ledger.add({
        proId: payout.proId,
        bookingId: null,
        payoutId: payout.id,
        kind: "payout_reversal",
        amountCents: payout.amountCents,
        availableAt: this.clock.now().toISOString(),
        note: "Cash out failed — returned to balance",
      });
      throw err;
    }
    // From here the money has left. Never reverse it, even if saving the result fails.
    try {
      const updated = await this.ledger.updatePayout(payout.id, {
        status: res.status === "sent" ? "sent" : "approved",
        providerRef: res.providerRef,
        approvedBy: adminId,
      });
      if (res.status === "sent")
        await this.notifications.notify(payout.proId, "payout_sent", {
          amount: payout.amountCents,
          method: payout.method === "gcash" ? "GCash" : "bank account",
        });
      await this.audit.record(adminId, "payout.approve", "payout", payout.id, {
        amountCents: payout.amountCents,
      });
      return this.payoutDTO(updated);
    } catch (err) {
      this.log?.error(
        { err, payoutId: payout.id, providerRef: res.providerRef },
        "payout was sent but saving the result failed; reconcile manually",
      );
      return this.payoutDTO({
        ...claimed,
        status: res.status === "sent" ? "sent" : "approved",
      });
    }
  }

  private payoutDTO(p: {
    id: string;
    amountCents: number;
    status: PayoutDTO["status"];
    method: string;
    createdAt: string;
  }): PayoutDTO {
    return {
      id: p.id,
      amountCents: p.amountCents,
      status: p.status,
      method: p.method,
      createdAt: p.createdAt,
    };
  }
}

const shortName = (n: string | null) => {
  if (!n) return null;
  const [f, l] = n.trim().split(/\s+/);
  return l ? `${f} ${l[0]}.` : (f ?? null);
};
