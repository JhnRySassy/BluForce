import type {
  IBookingRepository,
  IDisputeRepository,
  IDueRepository,
  ILedgerRepository,
  IProRepository,
} from "../../repositories/interfaces";
import type { Clock } from "../../core/clock";
import { buildTrend } from "./overviewTrend";

/** W1 · Overview: KPIs and the "Needs attention" list. */
export class AdminOverviewService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly pros: IProRepository,
    private readonly disputes: IDisputeRepository,
    private readonly ledger: ILedgerRepository,
    private readonly due: IDueRepository,
    private readonly clock: Clock,
  ) {}

  async get(range: "today" | "7d" | "30d") {
    const now = this.clock.now();
    const since = new Date(now);
    if (range === "today") since.setHours(0, 0, 0, 0);
    else since.setDate(since.getDate() - (range === "7d" ? 7 : 30));
    const prevSince = new Date(
      since.getTime() - (now.getTime() - since.getTime()),
    );
    const [
      byStatus,
      gmv,
      fees,
      cashDue,
      pending,
      openCases,
      payouts,
      unmatched,
      trendRows,
    ] = await Promise.all([
      this.bookings.countByStatusSince(since),
      this.bookings.sumGmvSince(since),
      this.bookings.sumFeesSince(since),
      this.due.totals(since),
      this.pros.list({ page: 1, pageSize: 1, status: "submitted" }),
      this.disputes.list({ page: 1, pageSize: 1, status: "open" }),
      this.ledger.listPayouts({
        page: 1,
        pageSize: 200,
        status: "requested",
      }),
      this.bookings.list({ statuses: ["MATCHING"], page: 1, pageSize: 100 }),
      this.bookings.listTrendRowsSince(prevSince),
    ]);
    const tenMinAgo = now.getTime() - 10 * 60_000;
    return {
      bookings: Object.values(byStatus).reduce((s, n) => s + n, 0),
      byStatus,
      gmvCents: gmv,
      serviceFeeCents: fees.serviceFeeCents,
      platformFeeCents: fees.platformFeeCents,
      revenueCents: fees.serviceFeeCents + fees.platformFeeCents,
      cashDueOwedCents: cashDue.owedCents,
      cashDueCollectedCents: cashDue.collectedCents,
      trend: buildTrend(trendRows, now, since, range === "today"),
      needsAttention: {
        applicationsWaiting: pending.total,
        openDisputes: openCases.total,
        unmatchedOver10Min: unmatched.items.filter(
          (b) => new Date(b.createdAt).getTime() < tenMinAgo,
        ).length,
        payoutsToApproveCents: payouts.items.reduce(
          (s, p) => s + p.amountCents,
          0,
        ),
        payoutsToApproveCount: payouts.total,
      },
    };
  }
}
