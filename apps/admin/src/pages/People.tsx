import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { d, peso } from "../lib/format";
import type {
  CustomerDetail,
  CustomerRow,
  PageOf,
  ProDetail,
  ProRow,
} from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Field,
  KV,
  Modal,
  PageHead,
  Pager,
  Pill,
  State,
  useAction,
} from "../components/ui";

type UserAction =
  | null
  | "unsuspend"
  | "message"
  | "suspend"
  | "warn"
  | "credit"
  | "signout"
  | "deactivate"
  | "reactivate"
  | "delete";

function UserActions({
  id,
  kind,
  status,
  suspended,
}: {
  id: string;
  kind: "pro" | "customer";
  status: string;
  suspended?: boolean;
}) {
  const { can } = useAuth();
  const [m, setM] = useState<UserAction>(null);
  const [text, setText] = useState("");
  const [days, setDays] = useState("7");
  const [amount, setAmount] = useState("");
  const inv = [[kind, id], [kind === "pro" ? "pros" : "customers"]];
  const run = useAction((a: Exclude<UserAction, null>) => {
    switch (a) {
      case "unsuspend":
        return api.post(`/admin/pros/${id}/unsuspend`);
      case "message":
        return api.post(`/admin/users/${id}/message`, { body: text });
      case "suspend":
        return api.post(`/admin/pros/${id}/suspend`, {
          reason: text,
          days: days ? Number(days) : undefined,
        });
      case "warn":
        return api.post(`/admin/pros/${id}/warn`, { note: text });
      case "credit":
        return api.post(`/admin/customers/${id}/credits`, {
          amountCents: Math.round(Number(amount) * 100),
          reason: text,
        });
      case "signout":
        return api.post(`/admin/users/${id}/sign-out`);
      case "deactivate":
        return api.post(`/admin/users/${id}/deactivate`);
      case "reactivate":
        return api.post(`/admin/users/${id}/reactivate`);
      case "delete":
        return api.post(`/admin/users/${id}/delete`);
    }
  }, inv);
  const open = (a: UserAction) => {
    setText("");
    setAmount("");
    setM(a);
  };
  if (!can("people.manage") && !can("promos.manage")) return null;
  return (
    <>
      <div className="row">
        {can("people.manage") && (
          <button className="btn line" onClick={() => open("message")}>
            Message
          </button>
        )}
        {kind === "pro" &&
          can("people.manage") &&
          (suspended ? (
            <button
              className="btn line"
              onClick={() => run.mutate("unsuspend")}
            >
              Lift suspension
            </button>
          ) : (
            <>
              <button className="btn line" onClick={() => open("warn")}>
                Warn
              </button>
              <button className="btn danger" onClick={() => open("suspend")}>
                Suspend
              </button>
            </>
          ))}
        {kind === "customer" && can("promos.manage") && (
          <button className="btn line" onClick={() => open("credit")}>
            Add credit
          </button>
        )}
        {can("people.manage") && (
          <button className="btn line" onClick={() => open("signout")}>
            Sign out devices
          </button>
        )}
        {can("people.manage") &&
          (status === "deactivated" ? (
            <button className="btn line" onClick={() => open("reactivate")}>
              Reactivate
            </button>
          ) : (
            <button className="btn line" onClick={() => open("deactivate")}>
              Deactivate
            </button>
          ))}
        {can("people.manage") && status !== "deletion_requested" && (
          <button className="btn danger" onClick={() => open("delete")}>
            Delete account
          </button>
        )}
      </div>
      {m && m !== "unsuspend" && (
        <Modal
          title={
            {
              message: "Send a message",
              suspend: "Suspend pro",
              warn: "Warn pro",
              credit: "Add credit",
              signout: "Sign out all devices?",
              deactivate: "Deactivate account?",
              reactivate: "Reactivate account?",
              delete: "Schedule account deletion?",
            }[m]
          }
          danger={m === "suspend" || m === "delete" || m === "deactivate"}
          disabled={
            (["message", "suspend", "warn", "credit"].includes(m) &&
              text.trim().length < 3) ||
            (m === "credit" && !(Number(amount) >= 1))
          }
          onClose={() => setM(null)}
          onSubmit={() => run.mutateAsync(m)}
        >
          {m === "credit" && (
            <Field label="Amount (₱)">
              <input
                className="in"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
          )}
          {m === "suspend" && (
            <Field label="Days (blank = until lifted)">
              <input
                className="in"
                type="number"
                value={days}
                onChange={(e) => setDays(e.target.value)}
              />
            </Field>
          )}
          {["message", "suspend", "warn", "credit"].includes(m) && (
            <Field label={m === "message" ? "Message" : "Reason"}>
              <textarea
                className="in"
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </Field>
          )}
          {m === "delete" && (
            <p className="mut" style={{ margin: 0 }}>
              Personal data is anonymised after the retention period and the
              user is signed out. Booking records are kept for accounting. This
              can’t be undone.
            </p>
          )}
          {m === "deactivate" && (
            <p className="mut" style={{ margin: 0 }}>
              They’re signed out and can’t sign back in until reactivated.
            </p>
          )}
        </Modal>
      )}
    </>
  );
}

export function ProsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["pros", page, search, status],
    queryFn: () =>
      api.get<PageOf<ProRow>>("/admin/pros", {
        page,
        pageSize: 25,
        search,
        status,
      }),
  });
  return (
    <>
      <PageHead label="W5 · Pros" title="Pros" />
      <div className="row">
        <input
          className="in"
          style={{ maxWidth: 260 }}
          placeholder="Search name"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="in"
          style={{ maxWidth: 200 }}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {[
            "approved",
            "submitted",
            "in_review",
            "action_needed",
            "suspended",
            "draft",
          ].map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
      </div>
      <div className="split">
        <div className="grow card">
          <State
            loading={q.isLoading}
            error={q.error}
            empty={!q.data?.items.length}
          >
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Rating</th>
                  <th>Jobs</th>
                  <th>Acceptance</th>
                  <th>Online</th>
                </tr>
              </thead>
              <tbody>
                {q.data?.items.map((p) => (
                  <tr
                    key={p.id}
                    className={`clickable ${sel === p.id ? "sel" : ""}`}
                    onClick={() => setSel(p.id)}
                  >
                    <td style={{ fontWeight: 800 }}>
                      {p.fullName}
                      {p.warnings > 0 && (
                        <span className="pill warn" style={{ marginLeft: 6 }}>
                          {p.warnings} warn
                        </span>
                      )}
                    </td>
                    <td>
                      <Pill value={p.suspendedUntil ? "suspended" : p.status} />
                    </td>
                    <td>
                      {p.ratingCount
                        ? `${p.ratingAvg.toFixed(1)} (${p.ratingCount})`
                        : "—"}
                    </td>
                    <td>{p.completedJobs}</td>
                    <td>
                      {p.acceptanceRate == null ? "—" : `${p.acceptanceRate}%`}
                    </td>
                    <td>
                      {p.isOnline ? (
                        <Pill value="active" label="Online" />
                      ) : (
                        <span className="mut">Offline</span>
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
        <div className="side-panel">
          {sel ? (
            <ProPanel id={sel} />
          ) : (
            <div className="card mut">Select a pro.</div>
          )}
        </div>
      </div>
    </>
  );
}

function ProPanel({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["pro", id],
    queryFn: () => api.get<ProDetail>(`/admin/pros/${id}`),
  });
  const p = q.data;
  return (
    <State loading={q.isLoading} error={q.error}>
      {p && (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2>{p.fullName}</h2>
          <KV k="Phone" v={p.phone ?? "—"} />
          <KV k="Email" v={p.email ?? "—"} />
          <KV
            k="Status"
            v={
              <Pill
                value={p.suspendedUntil ? "suspended" : p.verificationStatus}
              />
            }
          />
          {p.suspendedUntil && (
            <KV
              k="Suspended until"
              v={`${d(p.suspendedUntil)} — ${p.suspensionReason ?? ""}`}
            />
          )}
          <KV
            k="Rating"
            v={`${p.ratingAvg.toFixed(1)} · ${p.ratingCount} reviews`}
          />
          <KV k="Completed jobs" v={p.completedJobs} />
          <KV k="Warnings" v={p.warnings} />
          <KV k="Available balance" v={peso(p.balance.availableCents)} />
          <KV k="Pending" v={peso(p.balance.pendingCents)} />
          <KV k="Earned this month" v={peso(p.earnedThisMonthCents)} />
          <KV
            k="Payout account"
            v={
              p.payoutAccount
                ? `${p.payoutAccount.type.toUpperCase()} ••${p.payoutAccount.last4}`
                : "Not set"
            }
          />
          <div className="lbl">Documents</div>
          {p.documents.map((doc) => (
            <KV
              key={doc.type}
              k={doc.type.replace("_", " ")}
              v={
                <>
                  <Pill value={doc.status} />
                  {doc.expiresAt && (
                    <span className="mut"> exp {d(doc.expiresAt)}</span>
                  )}
                </>
              }
            />
          ))}
          <UserActions
            id={p.userId}
            kind="pro"
            status="active"
            suspended={
              !!p.suspendedUntil && new Date(p.suspendedUntil) > new Date()
            }
          />
        </div>
      )}
    </State>
  );
}

export function CustomersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["customers", page, search],
    queryFn: () =>
      api.get<PageOf<CustomerRow>>("/admin/customers", {
        page,
        pageSize: 25,
        search,
      }),
  });
  return (
    <>
      <PageHead label="W6 · Customers" title="Customers" />
      <input
        className="in"
        style={{ maxWidth: 300 }}
        placeholder="Search name, email or phone"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <div className="split">
        <div className="grow card">
          <State
            loading={q.isLoading}
            error={q.error}
            empty={!q.data?.items.length}
          >
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th>Bookings</th>
                  <th>Status</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {q.data?.items.map((c) => (
                  <tr
                    key={c.id}
                    className={`clickable ${sel === c.id ? "sel" : ""}`}
                    onClick={() => setSel(c.id)}
                  >
                    <td style={{ fontWeight: 800 }}>{c.fullName ?? "—"}</td>
                    <td>{c.email ?? c.phone}</td>
                    <td>{c.bookings}</td>
                    <td>
                      <Pill value={c.status} />
                    </td>
                    <td>{d(c.createdAt)}</td>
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
        <div className="side-panel">
          {sel ? (
            <CustomerPanel id={sel} />
          ) : (
            <div className="card mut">Select a customer.</div>
          )}
        </div>
      </div>
    </>
  );
}

function CustomerPanel({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["customer", id],
    queryFn: () => api.get<CustomerDetail>(`/admin/customers/${id}`),
  });
  const c = q.data;
  return (
    <State loading={q.isLoading} error={q.error}>
      {c && (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2>{c.fullName ?? "Customer"}</h2>
          <KV k="Email" v={c.email ?? "—"} />
          <KV k="Phone" v={c.phone ?? "—"} />
          <KV k="Status" v={<Pill value={c.status} />} />
          <KV k="Credits" v={peso(c.creditsCents)} />
          <KV k="Bookings" v={c.bookingCount} />
          <div className="lbl">Recent bookings</div>
          {c.bookings.map((b) => (
            <KV
              key={b.id}
              k={<Link to={`/bookings/${b.id}`}>{b.code}</Link>}
              v={
                <>
                  <Pill value={b.status} /> {peso(b.totalCents)}
                </>
              }
            />
          ))}
          <UserActions id={c.id} kind="customer" status={c.status} />
        </div>
      )}
    </State>
  );
}
