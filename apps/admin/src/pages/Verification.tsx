import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { dt, d as day } from "../lib/format";
import type { ApplicationDTO, PageOf, QueueItem } from "../lib/types";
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

const DOC_LABEL: Record<string, string> = {
  government_id: "Government ID",
  selfie: "Selfie",
  nbi_clearance: "NBI clearance",
  certificate: "Certificate",
};
const PASS = 16;

export function VerificationPage() {
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["applications", page],
    queryFn: () =>
      api.get<PageOf<QueueItem>>("/admin/applications", { page, pageSize: 20 }),
  });
  return (
    <>
      <PageHead label="W4 · Pro verification" title="Applications" />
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
                  <th>Applicant</th>
                  <th>Status</th>
                  <th>Quiz</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {q.data?.items.map((a) => (
                  <tr
                    key={a.proId}
                    className={`clickable ${sel === a.proId ? "sel" : ""}`}
                    onClick={() => setSel(a.proId)}
                  >
                    <td style={{ fontWeight: 800 }}>{a.fullName ?? "—"}</td>
                    <td>
                      <Pill value={a.status} />
                    </td>
                    <td>{a.quizScore ?? "—"}/20</td>
                    <td>{dt(a.submittedAt)}</td>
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
            <ApplicationPanel id={sel} onDone={() => setSel(null)} />
          ) : (
            <div className="card mut">Select an applicant.</div>
          )}
        </div>
      </div>
    </>
  );
}

function ApplicationPanel({ id, onDone }: { id: string; onDone: () => void }) {
  const q = useQuery({
    queryKey: ["application", id],
    queryFn: () => api.get<ApplicationDTO>(`/admin/applications/${id}`),
  });
  const [modal, setModal] = useState<null | "approve" | "resubmit">(null);
  const [note, setNote] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const inv = [["application", id], ["applications"], ["overview"]];
  const approve = useAction(
    () =>
      api.post(`/admin/applications/${id}/approve`, {
        note: note || undefined,
      }),
    inv,
    "Pro approved",
  );
  const resubmit = useAction(
    () =>
      api.post(`/admin/applications/${id}/request-resubmission`, {
        note,
        documentTypes: types,
      }),
    inv,
    "Resubmission requested",
  );
  const a = q.data;
  const ready =
    !!a &&
    a.orientationDone &&
    (a.quizScore ?? 0) >= PASS &&
    a.payoutAccountSet &&
    a.documents.some((x) => x.type === "government_id") &&
    a.documents.some((x) => x.type === "selfie");
  return (
    <State loading={q.isLoading} error={q.error}>
      {a && (
        <div
          className="card"
          style={{ display: "flex", flexDirection: "column", gap: 10 }}
        >
          <h2>{a.fullName}</h2>
          <KV k="Status" v={<Pill value={a.status} />} />
          <KV k="Skills" v={a.skills.join(", ") || "—"} />
          <KV k="Orientation" v={a.orientationDone ? "Done" : "Not done"} />
          <KV k="Quiz" v={`${a.quizScore ?? "—"}/20 (pass ${PASS})`} />
          <KV k="Payout account" v={a.payoutAccountSet ? "Set" : "Missing"} />
          <div className="lbl" style={{ marginTop: 6 }}>
            Documents
          </div>
          {a.documents.map((doc) => (
            <div key={doc.id} className="kv">
              <span>
                {DOC_LABEL[doc.type] ?? doc.type}
                {doc.expiresAt && (
                  <span className="mut"> · exp {day(doc.expiresAt)}</span>
                )}
              </span>
              <span className="row">
                <Pill value={doc.status} />
                {doc.url && (
                  <a href={doc.url} target="_blank" rel="noreferrer">
                    Open
                  </a>
                )}
              </span>
            </div>
          ))}
          <div className="row" style={{ marginTop: 6 }}>
            <button
              className="btn"
              disabled={!ready}
              title={ready ? "" : "Checklist incomplete"}
              onClick={() => setModal("approve")}
            >
              Approve
            </button>
            <button className="btn line" onClick={() => setModal("resubmit")}>
              Request resubmission
            </button>
          </div>
          {modal === "approve" && (
            <Modal
              title={`Approve ${a.fullName}?`}
              submitLabel="Approve pro"
              onClose={() => setModal(null)}
              onSubmit={async () => {
                await approve.mutateAsync(undefined);
                onDone();
              }}
            >
              <p className="mut" style={{ margin: 0 }}>
                They’ll see “You’re verified” and can go online.
              </p>
              <Field label="Note (optional)">
                <input
                  className="in"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
            </Modal>
          )}
          {modal === "resubmit" && (
            <Modal
              title="Ask for new documents"
              submitLabel="Send request"
              disabled={note.trim().length < 5 || !types.length}
              onClose={() => setModal(null)}
              onSubmit={() => resubmit.mutateAsync(undefined)}
            >
              {Object.entries(DOC_LABEL).map(([k, l]) => (
                <label key={k} className="row">
                  <input
                    type="checkbox"
                    checked={types.includes(k)}
                    onChange={(e) =>
                      setTypes(
                        e.target.checked
                          ? [...types, k]
                          : types.filter((t) => t !== k),
                      )
                    }
                  />{" "}
                  {l}
                </label>
              ))}
              <Field label="What needs fixing (sent to the applicant)">
                <textarea
                  className="in"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
            </Modal>
          )}
        </div>
      )}
    </State>
  );
}
