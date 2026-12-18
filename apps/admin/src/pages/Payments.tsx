import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { dt, peso } from "../lib/format";
import type {
  AdminPayment,
  PageOf,
  Payout,
  ProDue,
  Refund,
} from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Chips,
  Modal,
  PageHead,
  Pager,
  Pill,
  State,
  useAction,
} from "../components/ui";

type Tab = "payouts" | "dues" | "payments" | "refunds";
export function PaymentsPage() {
  const [tab, setTab] = useState<Tab>("payouts");
  return (
    <>
      <PageHead
        label="W7 · Payments & payouts"
        title="Money"
        actions={
          <Chips
            value={tab}
            onChange={setTab}
            options={[
              { value: "payouts", label: "Payouts" },
              { value: "dues", label: "Cash dues" },
              { value: "payments", label: "Payments" },
              { value: "refunds", label: "Refunds" },
            ]}
          />
        }
      />
      {tab === "payouts" ? (
        <Payouts />
      ) : tab === "dues" ? (
        <Dues />
      ) : tab === "payments" ? (
        <Payments />
      ) : (
        <Refunds />
      )}
    </>
  );
}

function Payouts() {
  const { can } = useAuth();
  const [status, setStatus] = useState("requested");
  const [page, setPage] = useState(1);
  const [confirm, setConfirm] = useState<Payout | null>(null);
  const q = useQuery({
    queryKey: ["payouts", status, page],
    queryFn: () =>
      api.get<PageOf<Payout>>("/admin/payouts", { status, page, pageSize: 25 }),
  });
  const approve = useAction(
    (id: string) => api.post(`/admin/payouts/${id}/approve`),
    [["payouts"], ["overview"]],
    "Payout approved",
  );
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 10 }}>
        <Chips
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          options={[
            { value: "requested", label: "To approve" },
            { value: "approved", label: "Approved" },
            { value: "sent", label: "Sent" },
            { value: "on_hold", label: "On hold" },
            { value: "failed", label: "Failed" },
          ]}
        />
      </div>
      <State
        loading={q.isLoading}
        error={q.error}
        empty={!q.data?.items.length}
      >
        <table>
          <thead>
            <tr>
              <th>Requested</th>
              <th>Pro</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {q.data?.items.map((p) => (
              <tr key={p.id}>
                <td>{dt(p.createdAt)}</td>
                <td className="mono">{p.proId.slice(0, 8)}</td>
                <td>{p.method.toUpperCase()}</td>
                <td style={{ fontWeight: 800 }}>{peso(p.amountCents)}</td>
                <td>
                  <Pill value={p.status} />
                  {p.holdReason && <div className="mut">{p.holdReason}</div>}
                </td>
                <td>
                  {p.status === "requested" && can("payouts.approve") && (
                    <button className="btn" onClick={() => setConfirm(p)}>
                      Approve & send
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {q.data && (
          <Pager
            page={page}
            pageSize={25}
            total={q.data.total}
            onPage={setPage}
          />
        )}
      </State>
      {confirm && (
        <Modal
          title={`Send ${peso(confirm.amountCents)}?`}
          submitLabel="Approve payout"
          onClose={() => setConfirm(null)}
          onSubmit={() => approve.mutateAsync(confirm.id)}
        >
          <p className="mut" style={{ margin: 0 }}>
            This approves the payout to the pro’s {confirm.method.toUpperCase()}{" "}
            account. Send the transfer, then it’s marked sent.
          </p>
        </Modal>
      )}
    </div>
  );
}

function Dues() {
  const q = useQuery({
    queryKey: ["dues"],
    queryFn: () => api.get<ProDue[]>("/admin/dues"),
    refetchInterval: 30_000,
  });
  const total = q.data?.reduce((s, d) => s + d.owedCents, 0) ?? 0;
  return (
    <div className="card">
      <p className="mut" style={{ marginTop: 0 }}>
        Pros na may utang sa BLUFORCE mula sa cash jobs (platform fee + service
        fee). Nababawasan ito kapag may online earnings sila o kapag nag-Pay
        now.
        {q.data?.length ? ` Total: ${peso(total)}` : ""}
      </p>
      <State loading={q.isLoading} error={q.error} empty={!q.data?.length}>
        <table>
          <thead>
            <tr>
              <th>Pro</th>
              <th>Phone</th>
              <th>Cash jobs</th>
              <th>Oldest cash job</th>
              <th>Owes</th>
            </tr>
          </thead>
          <tbody>
            {q.data?.map((d) => (
              <tr key={d.proId}>
                <td>
                  {d.proName ?? (
                    <span className="mono">{d.proId.slice(0, 8)}</span>
                  )}
                </td>
                <td>{d.phone ?? "—"}</td>
                <td>{d.cashJobs}</td>
                <td>{d.oldestAt ? dt(d.oldestAt) : "—"}</td>
                <td style={{ fontWeight: 800 }}>{peso(d.owedCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </State>
    </div>
  );
}

function Payments() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const q = useQuery({
    queryKey: ["payments", status, page],
    queryFn: () =>
      api.get<PageOf<AdminPayment>>("/admin/payments", {
        status,
        page,
        pageSize: 25,
      }),
  });
  return (
    <div className="card">
      <select
        className="in"
        style={{ maxWidth: 220, marginBottom: 10 }}
        value={status}
        onChange={(e) => {
          setStatus(e.target.value);
          setPage(1);
        }}
      >
        <option value="">All statuses</option>
        {[
          "paid",
          "pending",
          "failed",
          "refunded",
          "partially_refunded",
          "cash_due",
          "cash_collected",
        ].map((s) => (
          <option key={s} value={s}>
            {s.replace("_", " ")}
          </option>
        ))}
      </select>
      <State
        loading={q.isLoading}
        error={q.error}
        empty={!q.data?.items.length}
      >
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Booking</th>
              <th>Purpose</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Refunded</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {q.data?.items.map((p) => (
              <tr key={p.id}>
                <td>{dt(p.createdAt)}</td>
                <td>
                  {p.bookingId ? (
                    <Link to={`/bookings/${p.bookingId}`}>Open</Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{p.purpose}</td>
                <td>{p.method}</td>
                <td>{peso(p.amountCents)}</td>
                <td>{p.refundedCents ? peso(p.refundedCents) : "—"}</td>
                <td>
                  <Pill value={p.status} />
                  {p.failureReason && (
                    <div className="mut">{p.failureReason}</div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {q.data && (
          <Pager
            page={page}
            pageSize={25}
            total={q.data.total}
            onPage={setPage}
          />
        )}
      </State>
    </div>
  );
}

function Refunds() {
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ["refunds", page],
    queryFn: () =>
      api.get<PageOf<Refund>>("/admin/refunds", { page, pageSize: 25 }),
  });
  return (
    <div className="card">
      <State
        loading={q.isLoading}
        error={q.error}
        empty={!q.data?.items.length}
      >
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Amount</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {q.data?.items.map((r) => (
              <tr key={r.id}>
                <td>{dt(r.createdAt)}</td>
                <td>{peso(r.amountCents)}</td>
                <td>{r.reason}</td>
                <td>
                  <Pill value={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {q.data && (
          <Pager
            page={page}
            pageSize={25}
            total={q.data.total}
            onPage={setPage}
          />
        )}
      </State>
    </div>
  );
}
