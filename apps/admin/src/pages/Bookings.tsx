import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { bookingStateMachine } from "@bluforce/shared";
import { api } from "../lib/api";
import { BOOKING_STATUS_LABEL, dt, peso } from "../lib/format";
import type { BookingDTO, BookingDetail, PageOf } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Chips,
  Field,
  KV,
  Modal,
  PageHead,
  Pager,
  SearchInput,
  Pill,
  State,
  useAction,
} from "../components/ui";

type Filter = "all" | "live" | "disputed" | "done";
export function BookingsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const nav = useNavigate();
  const q = useQuery({
    queryKey: ["bookings", filter, page, search],
    queryFn: () =>
      api.get<PageOf<BookingDTO>>("/admin/bookings", {
        filter: filter === "all" ? undefined : filter,
        search,
        page,
        pageSize: 25,
      }),
  });
  return (
    <>
      <PageHead label="W2 · Bookings" title="All bookings" />
      <div className="toolbar">
        <Chips
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
          options={[
            { value: "all", label: "All" },
            { value: "live", label: "Live" },
            { value: "disputed", label: "Disputed" },
            { value: "done", label: "Done" },
          ]}
        />
        <div className="spacer" style={{ flex: "1 1 260px", maxWidth: 320 }}>
          <SearchInput
            value={search}
            placeholder="Search code, e.g. BF-10423"
            width={320}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
          />
        </div>
      </div>
      <div className="card">
        <State
          loading={q.isLoading}
          error={q.error}
          empty={!q.data?.items.length}
          emptyTitle="No bookings found"
          emptyHint="Try a different filter or search."
        >
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Service</th>
                <th>Customer</th>
                <th>Pro</th>
                <th>When</th>
                <th>Status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {q.data?.items.map((b) => (
                <tr
                  key={b.id}
                  className="clickable"
                  onClick={() => nav(`/bookings/${b.id}`)}
                >
                  <td style={{ fontWeight: 800 }}>{b.code}</td>
                  <td>{b.service.name}</td>
                  <td>{b.customer.fullName}</td>
                  <td>{b.pro?.fullName ?? "—"}</td>
                  <td>{dt(b.scheduledAt ?? b.createdAt)}</td>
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
    </>
  );
}

export function BookingDetailPage() {
  const { id = "" } = useParams();
  const { can } = useAuth();
  const key = ["booking", id];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api.get<BookingDetail>(`/admin/bookings/${id}`),
    refetchInterval: 15_000,
  });
  const [modal, setModal] = useState<null | "cancel" | "refund" | "reassign">(
    null,
  );
  const [reason, setReason] = useState("");
  const [refund, setRefund] = useState(true);
  const [amount, setAmount] = useState("");
  const inv = [key, ["bookings"]];
  const cancel = useAction(
    () => api.post(`/admin/bookings/${id}/cancel`, { reason, refund }),
    inv,
    "Booking cancelled",
  );
  const doRefund = useAction(
    () =>
      api.post(`/admin/bookings/${id}/refund`, {
        amountCents: Math.round(Number(amount) * 100),
        reason,
      }),
    inv,
    "Refund issued",
  );
  const reassign = useAction(
    () => api.post(`/admin/bookings/${id}/reassign`),
    inv,
    "Finding another pro…",
  );
  const b = q.data;
  return (
    <State loading={q.isLoading} error={q.error}>
      {b && (
        <>
          <div className="row">
            <Link to="/bookings">← Bookings</Link>
          </div>
          <PageHead
            label={`Booking · ${b.service.name}`}
            title={b.code}
            actions={
              can("bookings.manage") && (
                <>
                  {["ACCEPTED", "MATCHING", "EN_ROUTE"].includes(b.status) && (
                    <button
                      className="btn line"
                      onClick={() => setModal("reassign")}
                    >
                      Reassign pro
                    </button>
                  )}
                  {b.payments.some(
                    (p) =>
                      p.status === "paid" || p.status === "partially_refunded",
                  ) && (
                    <button
                      className="btn line"
                      onClick={() => setModal("refund")}
                    >
                      Refund
                    </button>
                  )}
                  {!bookingStateMachine.isTerminal(b.status) && (
                    <button
                      className="btn danger"
                      onClick={() => setModal("cancel")}
                    >
                      Cancel booking
                    </button>
                  )}
                </>
              )
            }
          />
          <div className="split">
            <div
              className="grow"
              style={{ display: "flex", flexDirection: "column", gap: 16 }}
            >
              <div className="card">
                <KV
                  k="Status"
                  v={
                    <Pill
                      value={b.status}
                      label={BOOKING_STATUS_LABEL[b.status]}
                    />
                  }
                />
                <KV k="Customer" v={b.customer.fullName} />
                <KV k="Pro" v={b.pro?.fullName ?? "Not assigned"} />
                <KV k="Address" v={`${b.address.line1}, ${b.address.city}`} />
                <KV
                  k="Scheduled"
                  v={b.scheduledAt ? dt(b.scheduledAt) : "ASAP"}
                />
                <KV k="Details" v={b.description || "—"} />
                <KV
                  k="Payment"
                  v={`${b.paymentMethod.toUpperCase()} · ${b.paymentStatus ?? "—"}`}
                />
              </div>
              <div className="card">
                <h2 style={{ marginBottom: 8 }}>Payments</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Purpose</th>
                      <th>Method</th>
                      <th>Amount</th>
                      <th>Refunded</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.payments.map((p) => (
                      <tr key={p.id}>
                        <td>{p.purpose}</td>
                        <td>{p.method}</td>
                        <td>{peso(p.amountCents)}</td>
                        <td>{p.refundedCents ? peso(p.refundedCents) : "—"}</td>
                        <td>
                          <Pill value={p.status} />
                        </td>
                        <td>{dt(p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="card">
                <h2 style={{ marginBottom: 8 }}>Chat ({b.messages.length})</h2>
                {b.messages.length ? (
                  b.messages.map((m) => (
                    <div key={m.id} className="kv">
                      <span>
                        <b>
                          {m.senderId === b.customer.id ? "Customer" : "Pro"}:
                        </b>{" "}
                        {m.body}
                      </span>
                      <span className="mut">{dt(m.createdAt)}</span>
                    </div>
                  ))
                ) : (
                  <p className="mut">No messages.</p>
                )}
              </div>
            </div>
            <div
              className="side-panel"
              style={{ display: "flex", flexDirection: "column", gap: 16 }}
            >
              <div className="card">
                <h2 style={{ marginBottom: 8 }}>Price</h2>
                <KV k="Job" v={peso(b.price.jobPriceCents)} />
                <KV k="Service fee" v={peso(b.price.serviceFeeCents)} />
                {b.price.discountCents > 0 && (
                  <KV k="Promo" v={`−${peso(b.price.discountCents)}`} />
                )}
                {b.price.creditsAppliedCents > 0 && (
                  <KV k="Credits" v={`−${peso(b.price.creditsAppliedCents)}`} />
                )}
                <KV k="Customer total" v={peso(b.price.totalCents)} />
                <KV k="Platform fee" v={peso(b.price.platformFeeCents)} />
                <KV k="Pro earns" v={peso(b.price.proEarningsCents)} />
              </div>
              {b.extraWork.length > 0 && (
                <div className="card">
                  <h2 style={{ marginBottom: 8 }}>Extra work</h2>
                  {b.extraWork.map((x) => (
                    <KV
                      key={x.id}
                      k={x.description}
                      v={
                        <>
                          {peso(x.amountCents)} <Pill value={x.status} />
                        </>
                      }
                    />
                  ))}
                </div>
              )}
              <div className="card timeline">
                <h2 style={{ marginBottom: 8 }}>Timeline</h2>
                {b.events.map((e, i) => (
                  <div key={i}>
                    <i />
                    <span>
                      <b>{BOOKING_STATUS_LABEL[e.toStatus]}</b> · {dt(e.at)}
                      {e.note && (
                        <>
                          <br />
                          <span className="mut">{e.note}</span>
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {modal === "cancel" && (
            <Modal
              title={`Cancel ${b.code}?`}
              danger
              submitLabel="Cancel booking"
              disabled={reason.trim().length < 3}
              onClose={() => setModal(null)}
              onSubmit={() => cancel.mutateAsync(undefined)}
            >
              <Field label="Reason (sent to both sides)">
                <textarea
                  className="in"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
              <label className="row">
                <input
                  type="checkbox"
                  checked={refund}
                  onChange={(e) => setRefund(e.target.checked)}
                />{" "}
                Refund the customer in full
              </label>
            </Modal>
          )}
          {modal === "refund" && (
            <Modal
              title="Issue refund"
              submitLabel="Refund"
              disabled={!(Number(amount) > 0) || reason.trim().length < 3}
              onClose={() => setModal(null)}
              onSubmit={() => doRefund.mutateAsync(undefined)}
            >
              <Field label="Amount (₱)">
                <input
                  className="in"
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
              <Field label="Reason">
                <input
                  className="in"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Field>
            </Modal>
          )}
          {modal === "reassign" && (
            <Modal
              title="Reassign to another pro?"
              submitLabel="Find new pro"
              onClose={() => setModal(null)}
              onSubmit={() => reassign.mutateAsync(undefined)}
            >
              <p className="mut" style={{ margin: 0 }}>
                The current pro is released and the booking goes back to
                matching.
              </p>
            </Modal>
          )}
        </>
      )}
    </State>
  );
}
