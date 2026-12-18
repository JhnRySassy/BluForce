import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AdminRole } from "@bluforce/shared";
import { api } from "../lib/api";
import { dt } from "../lib/format";
import type { AuditEntry, Member, PageOf, Settings } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Field,
  Modal,
  PageHead,
  Pager,
  State,
  useAction,
} from "../components/ui";

const ROLES: AdminRole[] = ["admin", "ops", "verifier", "support", "finance"];
/** Field metadata: label, unit, and whether the stored value is centavos/basis points. */
const FIELDS: {
  key: keyof Settings;
  label: string;
  unit: string;
  scale?: number;
}[] = [
  { key: "platformFeeBps", label: "Platform fee", unit: "%", scale: 100 },
  { key: "serviceFeeCents", label: "Service fee", unit: "₱", scale: 100 },
  { key: "acceptWindowSeconds", label: "Offer window", unit: "sec" },
  { key: "matchingRadiusKm", label: "Matching radius", unit: "km" },
  { key: "maxOffersPerBooking", label: "Max offers per booking", unit: "pros" },
  {
    key: "lateCancelFeeCents",
    label: "Late-cancel fee",
    unit: "₱",
    scale: 100,
  },
  { key: "lateCancelWindowMinutes", label: "Late-cancel window", unit: "min" },
  { key: "noShowWaitMinutes", label: "No-show wait", unit: "min" },
  { key: "autoConfirmHours", label: "Auto-confirm after", unit: "hrs" },
  { key: "minCashOutCents", label: "Minimum cash-out", unit: "₱", scale: 100 },
  { key: "dueLimitCents", label: "Cash due limit", unit: "₱", scale: 100 },
  { key: "dueMaxDays", label: "Days to pay cash due", unit: "days" },
];

export function SettingsPage() {
  const { can, me } = useAuth();
  const s = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.get<Settings>("/admin/settings"),
  });
  const team = useQuery({
    queryKey: ["team"],
    queryFn: () => api.get<Member[]>("/admin/team"),
  });
  const [auditPage, setAuditPage] = useState(1);
  const audit = useQuery({
    queryKey: ["audit", auditPage],
    queryFn: () =>
      api.get<PageOf<AuditEntry>>("/admin/audit-log", {
        page: auditPage,
        pageSize: 20,
      }),
  });
  const [form, setForm] = useState<Record<string, string>>({});
  useEffect(() => {
    if (s.data)
      setForm(
        Object.fromEntries(
          FIELDS.map((f) => [f.key, String(s.data[f.key] / (f.scale ?? 1))]),
        ),
      );
  }, [s.data]);
  const save = useAction(
    () =>
      api.patch(
        "/admin/settings",
        Object.fromEntries(
          FIELDS.map((f) => [
            f.key,
            Math.round(Number(form[f.key]) * (f.scale ?? 1)),
          ]),
        ),
      ),
    [["settings"], ["audit"]],
    "Settings saved",
  );
  const [invite, setInvite] = useState<{
    email: string;
    role: AdminRole;
  } | null>(null);
  const inviteM = useAction(
    () => api.post("/admin/team", invite),
    [["team"], ["audit"]],
    "Invitation sent",
  );
  const setRole = useAction(
    (v: { userId: string; role: AdminRole }) =>
      api.patch(`/admin/team/${v.userId}`, { role: v.role }),
    [["team"], ["audit"]],
    "Role updated",
  );
  const [removing, setRemoving] = useState<Member | null>(null);
  const remove = useAction(
    (id: string) => api.delete(`/admin/team/${id}`),
    [["team"], ["audit"]],
    "Team member removed",
  );
  const edit = can("catalog.edit");
  const manage = can("team.manage");
  return (
    <>
      <PageHead label="W11 · Settings & team" title="Settings" />
      <div className="card">
        <h2 style={{ marginBottom: 10 }}>Platform rules</h2>
        <State loading={s.isLoading} error={s.error}>
          <div className="grid">
            {FIELDS.map((f) => (
              <Field key={f.key} label={`${f.label} (${f.unit})`}>
                <input
                  className="in"
                  type="number"
                  step="any"
                  disabled={!edit}
                  value={form[f.key] ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, [f.key]: e.target.value })
                  }
                />
              </Field>
            ))}
          </div>
          {save.error && (
            <div className="notice error" style={{ marginTop: 10 }}>
              {(save.error as Error).message}
            </div>
          )}
          {save.isSuccess && (
            <div
              className="notice"
              style={{
                marginTop: 10,
                background: "var(--okbg)",
                color: "var(--ok)",
              }}
            >
              Saved. New bookings use these rules.
            </div>
          )}
          {edit && (
            <button
              className="btn"
              style={{ marginTop: 12 }}
              disabled={save.isPending}
              onClick={() => save.mutate(undefined)}
            >
              Save changes
            </button>
          )}
        </State>
      </div>
      <div className="card">
        <div
          className="row"
          style={{ justifyContent: "space-between", marginBottom: 8 }}
        >
          <h2>Team</h2>
          {manage && (
            <button
              className="btn"
              onClick={() => setInvite({ email: "", role: "support" })}
            >
              Invite member
            </button>
          )}
        </div>
        <State loading={team.isLoading} error={team.error}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Since</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {team.data?.map((m) => (
                <tr key={m.userId}>
                  <td style={{ fontWeight: 800 }}>{m.fullName ?? "—"}</td>
                  <td>{m.email}</td>
                  <td>
                    {manage && m.userId !== me?.id ? (
                      <select
                        className="in"
                        style={{ maxWidth: 150 }}
                        value={m.role}
                        onChange={(e) =>
                          setRole.mutate({
                            userId: m.userId,
                            role: e.target.value as AdminRole,
                          })
                        }
                      >
                        {ROLES.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ textTransform: "capitalize" }}>
                        {m.role}
                      </span>
                    )}
                  </td>
                  <td>{dt(m.createdAt)}</td>
                  <td>
                    {manage && m.userId !== me?.id && (
                      <button
                        className="btn danger"
                        onClick={() => setRemoving(m)}
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </State>
      </div>
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Audit log</h2>
        <State
          loading={audit.isLoading}
          error={audit.error}
          empty={!audit.data?.items.length}
        >
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Action</th>
                <th>Target</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {audit.data?.items.map((a) => (
                <tr key={a.id}>
                  <td>{dt(a.createdAt)}</td>
                  <td className="mono">{a.action}</td>
                  <td className="mono">
                    {a.entity}
                    {a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ""}
                  </td>
                  <td className="mono">{a.actorId?.slice(0, 8) ?? "system"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {audit.data && (
            <Pager
              page={auditPage}
              pageSize={20}
              total={audit.data.total}
              onPage={setAuditPage}
            />
          )}
        </State>
      </div>
      {invite && (
        <Modal
          title="Invite team member"
          submitLabel="Send invite"
          disabled={!/^\S+@\S+\.\S+$/.test(invite.email)}
          onClose={() => setInvite(null)}
          onSubmit={() => inviteM.mutateAsync(undefined)}
        >
          <Field label="Email">
            <input
              className="in"
              type="email"
              value={invite.email}
              onChange={(e) => setInvite({ ...invite, email: e.target.value })}
            />
          </Field>
          <Field label="Role">
            <select
              className="in"
              value={invite.role}
              onChange={(e) =>
                setInvite({ ...invite, role: e.target.value as AdminRole })
              }
            >
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <p className="mut" style={{ margin: 0 }}>
            They’ll get an email to set a password, then set up two-step
            sign-in.
          </p>
        </Modal>
      )}
      {removing && (
        <Modal
          title={`Remove ${removing.fullName ?? removing.email}?`}
          danger
          submitLabel="Remove"
          onClose={() => setRemoving(null)}
          onSubmit={() => remove.mutateAsync(removing.userId)}
        >
          <p className="mut" style={{ margin: 0 }}>
            They lose admin access immediately.
          </p>
        </Modal>
      )}
    </>
  );
}
