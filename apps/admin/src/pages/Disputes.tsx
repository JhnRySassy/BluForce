import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { dt, peso } from "../lib/format";
import type { DisputeDTO, PageOf } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Chips,
  Field,
  KV,
  PageHead,
  Pager,
  Pill,
  State,
  useAction,
} from "../components/ui";

const RESOLUTIONS = [
  ["release_to_pro", "Release payment to pro"],
  ["full_refund", "Full refund to customer"],
  ["partial_refund", "Partial refund"],
  ["free_revisit", "Free revisit"],
  ["warn_pro", "Warn the pro"],
  ["suspend_pro", "Suspend the pro"],
  ["no_show_fee", "Charge no-show fee"],
  ["waive", "Waive fee"],
  ["no_action", "No action"],
] as const;
const TYPE_LABEL: Record<DisputeDTO["type"], string> = {
  dispute: "Dispute",
  customer_report: "Customer report",
  pro_report: "Pro report",
  safety: "Safety",
};

export function DisputesPage() {
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["disputes", status, page],
    queryFn: () =>
      api.get<PageOf<DisputeDTO>>("/admin/disputes", {
        status,
        page,
        pageSize: 20,
      }),
  });
  return (
    <>
      <PageHead
        label="W3 · Disputes & reports"
        title="Cases"
        actions={
          <Chips
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
              setSel(null);
            }}
            options={[
              { value: "open", label: "Open" },
              { value: "resolved", label: "Resolved" },
            ]}
          />
        }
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
                  <th>Type</th>
                  <th>Booking</th>
                  <th>Reason</th>
                  <th>Held</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {q.data?.items.map((d) => (
                  <tr
                    key={d.id}
                    className={`clickable ${sel === d.id ? "sel" : ""}`}
                    onClick={() => setSel(d.id)}
                  >
                    <td>
                      <Pill
                        value={d.type === "safety" ? "open" : "pending"}
                        label={TYPE_LABEL[d.type]}
                      />
                    </td>
                    <td>{d.bookingCode}</td>
                    <td>{d.reason}</td>
                    <td>{d.holdCents ? peso(d.holdCents) : "—"}</td>
                    <td>{dt(d.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {q.data && (
              <Pager
                page={page}
                pageSize={20}
                total={q.data.total}
                onPage={setPage}
              />
            )}
          </State>
        </div>
        <div className="side-panel">
          {sel ? (
            <DisputePanel id={sel} />
          ) : (
            <div className="card mut">Select a case to review it.</div>
          )}
        </div>
      </div>
    </>
  );
}

function DisputePanel({ id }: { id: string }) {
  const { can } = useAuth();
  const q = useQuery({
    queryKey: ["dispute", id],
    queryFn: () => api.get<DisputeDTO>(`/admin/disputes/${id}`),
  });
  const [resolution, setResolution] =
    useState<(typeof RESOLUTIONS)[number][0]>("release_to_pro");
  const [refund, setRefund] = useState("");
  const [note, setNote] = useState("");
  const resolve = useAction(
    () =>
      api.post(`/admin/disputes/${id}/resolve`, {
        resolution,
        note,
        refundCents:
          resolution === "partial_refund"
            ? Math.round(Number(refund) * 100)
            : undefined,
      }),
    [["dispute", id], ["disputes"], ["overview"]],
    "Dispute resolved",
  );
  const d = q.data;
  return (
    <State loading={q.isLoading} error={q.error}>
      {d && (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2>
            {TYPE_LABEL[d.type]} ·{" "}
            <Link to={`/bookings/${d.bookingId}`}>{d.bookingCode}</Link>
          </h2>
          <KV k="Customer" v={d.customerName} />
          <KV k="Pro" v={d.proName} />
          <KV k="Reason" v={d.reason} />
          <KV k="Payment held" v={peso(d.holdCents)} />
          <div>
            <div className="lbl">Details</div>
            <p style={{ margin: "4px 0 0" }}>{d.details}</p>
          </div>
          {d.status === "resolved" ? (
            <div
              className="notice"
              style={{ background: "var(--okbg)", color: "var(--ok)" }}
            >
              Resolved: {d.resolution?.replace(/_/g, " ")}
              <br />
              <span style={{ fontWeight: 500 }}>{d.resolutionNote}</span>
            </div>
          ) : (
            can("disputes.resolve") && (
              <>
                <Field label="Decision">
                  <select
                    className="in"
                    value={resolution}
                    onChange={(e) =>
                      setResolution(e.target.value as typeof resolution)
                    }
                  >
                    {RESOLUTIONS.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                {resolution === "partial_refund" && (
                  <Field label="Refund amount (₱)">
                    <input
                      className="in"
                      type="number"
                      value={refund}
                      onChange={(e) => setRefund(e.target.value)}
                    />
                  </Field>
                )}
                <Field label="Note to both sides">
                  <textarea
                    className="in"
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </Field>
                {resolve.error && (
                  <div className="notice error">
                    {(resolve.error as Error).message}
                  </div>
                )}
                <button
                  className="btn"
                  disabled={note.trim().length < 3 || resolve.isPending}
                  onClick={() => resolve.mutate(undefined)}
                >
                  {resolve.isPending ? "Saving…" : "Resolve case"}
                </button>
              </>
            )
          )}
        </div>
      )}
    </State>
  );
}
