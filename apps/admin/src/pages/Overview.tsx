import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { BOOKING_STATUS_LABEL, peso } from "../lib/format";
import type { BookingDTO, Overview, PageOf } from "../lib/types";
import { Chips, PageHead, Pill, Stat, State } from "../components/ui";

type Range = "today" | "7d" | "30d";
export function OverviewPage() {
  const [range, setRange] = useState<Range>("7d");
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
  return (
    <>
      <PageHead
        label="W1 · Overview"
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
        {o.data && n && (
          <>
            <div className="grid">
              <Stat
                label="Bookings"
                value={o.data.bookings}
                sub={`${o.data.byStatus.PAID ?? 0} paid · ${o.data.byStatus.CANCELLED ?? 0} cancelled`}
              />
              <Stat label="Gross bookings" value={peso(o.data.gmvCents)} />
              <Stat label="Live now" value={live.data?.total ?? "—"} />
              <Stat
                label="Payouts to approve"
                value={peso(n.payoutsToApproveCents)}
                sub={`${n.payoutsToApproveCount} requests`}
              />
            </div>
            <div className="card">
              <h2 style={{ marginBottom: 8 }}>Needs attention</h2>
              <div className="grid">
                <Link to="/verification" className="card">
                  <div className="lbl">Applications waiting</div>
                  <div className="d" style={{ fontSize: 26 }}>
                    {n.applicationsWaiting}
                  </div>
                </Link>
                <Link to="/disputes" className="card">
                  <div className="lbl">Open disputes & reports</div>
                  <div className="d" style={{ fontSize: 26 }}>
                    {n.openDisputes}
                  </div>
                </Link>
                <Link to="/bookings" className="card">
                  <div className="lbl">Unmatched &gt; 10 min</div>
                  <div
                    className="d"
                    style={{
                      fontSize: 26,
                      color: n.unmatchedOver10Min ? "var(--bad)" : undefined,
                    }}
                  >
                    {n.unmatchedOver10Min}
                  </div>
                </Link>
                <Link to="/payments" className="card">
                  <div className="lbl">Payout requests</div>
                  <div className="d" style={{ fontSize: 26 }}>
                    {n.payoutsToApproveCount}
                  </div>
                </Link>
              </div>
            </div>
          </>
        )}
      </State>
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Live bookings</h2>
        <State
          loading={live.isLoading}
          error={live.error}
          empty={!live.data?.items.length}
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
