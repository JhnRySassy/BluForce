import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Clock, ShieldAlert, Wallet } from "lucide-react";
import { api } from "../lib/api";
import { BOOKING_STATUS_LABEL, peso } from "../lib/format";
import type { BookingDTO, Overview, PageOf } from "../lib/types";
import { Chips, PageHead, Pill, Stat, State } from "../components/ui";
import { AreaChart, Bars, Delta, Sparkline } from "../components/charts";

type Range = "today" | "7d" | "30d";
type Metric = "bookings" | "gmv" | "revenue";

const PREV_LABEL: Record<Range, string> = {
  today: "yesterday",
  "7d": "previous 7 days",
  "30d": "previous 30 days",
};
const statusTone = (s: string) =>
  s === "COMPLETED" || s === "PAID"
    ? "var(--ok)"
    : s === "CANCELLED" || s === "DISPUTED"
      ? "var(--bad)"
      : "var(--blue)";

export function OverviewPage() {
  const [range, setRange] = useState<Range>("7d");
  const [metric, setMetric] = useState<Metric>("revenue");
  const o = useQuery({
    queryKey: ["overview", range],
    queryFn: () => api.get<Overview>("/admin/overview", { range }),
    refetchInterval: 30_000,
  });
  const live = useQuery({
    queryKey: ["bookings", "live", 1, ""],
    queryFn: () =>
      api.get<PageOf<BookingDTO>>("/admin/bookings", {
        filter: "live",
        page: 1,
        pageSize: 8,
      }),
    refetchInterval: 15_000,
  });
  const n = o.data?.needsAttention;
  const t = o.data?.trend;
  const prev = PREV_LABEL[range];
  const series = t?.series ?? [];
  const chart = series.map((p) => ({
    label: p.label,
    value:
      metric === "bookings"
        ? p.bookings
        : metric === "gmv"
          ? p.gmvCents
          : p.revenueCents,
  }));
  const fmt = (v: number) => (metric === "bookings" ? String(v) : peso(v));
  const statusItems = Object.entries(o.data?.byStatus ?? {})
    .map(([s, v]) => ({
      label: BOOKING_STATUS_LABEL[s as keyof typeof BOOKING_STATUS_LABEL] ?? s,
      value: v,
      tone: statusTone(s),
    }))
    .sort((a, b) => b.value - a.value);
  const attentionTotal = n
    ? n.applicationsWaiting +
      n.openDisputes +
      n.unmatchedOver10Min +
      n.payoutsToApproveCount
    : 0;

  return (
    <>
      <PageHead
        label="Overview"
        title="Today at BLUFORCE"
        actions={
          <Chips
            value={range}
            onChange={setRange}
            options={[
              { value: "today", label: "Today" },
              { value: "7d", label: "7 days" },
              { value: "30d", label: "30 days" },
            ]}
          />
        }
      />
      <State loading={o.isLoading} error={o.error}>
        {o.data && n && t && (
          <>
            <div className="attention">
              <Link
                to="/verification"
                className={n.applicationsWaiting ? "warn-card" : undefined}
              >
                <span className="att-ico">
                  <BadgeCheck size={20} />
                </span>
                <span className="att-body">
                  <span className="lbl">Applications waiting</span>
                  <span className="d num">{n.applicationsWaiting}</span>
                </span>
              </Link>
              <Link
                to="/disputes"
                className={n.openDisputes ? "warn-card" : undefined}
              >
                <span className="att-ico">
                  <ShieldAlert size={20} />
                </span>
                <span className="att-body">
                  <span className="lbl">Open disputes & reports</span>
                  <span className="d num">{n.openDisputes}</span>
                </span>
              </Link>
              <Link
                to="/bookings"
                className={n.unmatchedOver10Min ? "hot" : undefined}
              >
                <span className="att-ico">
                  <Clock size={20} />
                </span>
                <span className="att-body">
                  <span className="lbl">Unmatched &gt; 10 min</span>
                  <span className="d num">{n.unmatchedOver10Min}</span>
                </span>
              </Link>
              <Link
                to="/payments"
                className={n.payoutsToApproveCount ? "warn-card" : undefined}
              >
                <span className="att-ico">
                  <Wallet size={20} />
                </span>
                <span className="att-body">
                  <span className="lbl">Payout requests</span>
                  <span className="d num">{n.payoutsToApproveCount}</span>
                </span>
              </Link>
            </div>
            {attentionTotal === 0 && (
              <div className="allclear">
                ✓ All clear: nothing needs your attention right now.
              </div>
            )}

            <div className="kpis">
              <Stat
                label="Bookings"
                value={o.data.bookings}
                delta={
                  <Delta
                    current={o.data.bookings}
                    previous={t.previous.bookings}
                    label={prev}
                  />
                }
                spark={<Sparkline values={series.map((p) => p.bookings)} />}
                sub={`${o.data.byStatus.PAID ?? 0} paid · ${o.data.byStatus.CANCELLED ?? 0} cancelled`}
              />
              <Stat
                label="Gross bookings"
                value={peso(o.data.gmvCents)}
                delta={
                  <Delta
                    current={o.data.gmvCents}
                    previous={t.previous.gmvCents}
                    label={prev}
                  />
                }
                spark={
                  <Sparkline
                    values={series.map((p) => p.gmvCents)}
                    color="var(--ok)"
                  />
                }
                sub="Total booking value"
              />
              <Stat
                label="Revenue"
                value={peso(o.data.revenueCents)}
                delta={
                  <Delta
                    current={o.data.revenueCents}
                    previous={t.previous.revenueCents}
                    label={prev}
                  />
                }
                spark={
                  <Sparkline
                    values={series.map((p) => p.revenueCents)}
                    color="#7d5cff"
                  />
                }
                sub="Service fee + platform fee"
              />
              <Stat
                label="Live now"
                value={live.data?.total ?? "—"}
                sub="Ongoing bookings"
              />
            </div>

            <div className="chart-grid">
              <div className="card">
                <div className="section-head">
                  <h2>Trend</h2>
                  <Chips
                    value={metric}
                    onChange={setMetric}
                    options={[
                      { value: "revenue", label: "Revenue" },
                      { value: "gmv", label: "Gross" },
                      { value: "bookings", label: "Bookings" },
                    ]}
                  />
                </div>
                <AreaChart data={chart} format={fmt} />
              </div>
              <div className="card">
                <div className="section-head">
                  <h2>Bookings by status</h2>
                </div>
                <Bars items={statusItems} />
              </div>
            </div>

            <div className="card">
              <div className="section-head">
                <h2>BLUFORCE earnings</h2>
              </div>
              <div className="earnings">
                <Stat
                  className="hero"
                  label="Total revenue"
                  value={peso(o.data.revenueCents)}
                  sub="Service fee + platform fee"
                />
                <div className="sub-grid">
                  <Stat
                    label="Service fee"
                    value={peso(o.data.serviceFeeCents)}
                    sub="Paid by customers"
                  />
                  <Stat
                    label="Platform fee"
                    value={peso(o.data.platformFeeCents)}
                    sub="Commission from pros"
                  />
                  <Link to="/payments" style={{ display: "contents" }}>
                    <Stat
                      className="stat-link"
                      label="Cash fees owed by pros"
                      value={peso(o.data.cashDueOwedCents)}
                      sub="Utang pa ng pros · tingnan kung sino →"
                    />
                  </Link>
                  <Stat
                    label="Cash fees collected"
                    value={peso(o.data.cashDueCollectedCents)}
                    sub="Nabayaran na (deduction o Pay now)"
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </State>
      <div className="card">
        <div className="section-head">
          <h2>Live bookings</h2>
          <Link to="/bookings">View all →</Link>
        </div>
        <State
          loading={live.isLoading}
          error={live.error}
          empty={!live.data?.items.length}
          emptyTitle="No live bookings"
          emptyHint="Ongoing bookings will show up here."
        >
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Service</th>
                <th>Customer</th>
                <th>Pro</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {live.data?.items.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link to={`/bookings/${b.id}`}>{b.code}</Link>
                  </td>
                  <td>{b.service.name}</td>
                  <td>{b.customer.fullName}</td>
                  <td>
                    {b.pro?.fullName ?? <span className="mut">Matching…</span>}
                  </td>
                  <td>
                    <Pill
                      value={b.status}
                      label={BOOKING_STATUS_LABEL[b.status]}
                    />
                  </td>
                  <td>{peso(b.price.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </State>
      </div>
    </>
  );
}
