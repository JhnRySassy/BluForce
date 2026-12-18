import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { d, peso } from "../lib/format";
import type { PageOf, Promo } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Field,
  Drawer,
  PageHead,
  Pager,
  Pill,
  Section,
  State,
  useAction,
} from "../components/ui";
import { useConfirm } from "../components/feedback";

const empty = {
  code: "",
  description: "",
  kind: "fixed" as "fixed" | "percent",
  value: "",
  maxDiscount: "",
  minSpend: "",
  maxRedemptions: "",
  perUserLimit: "1",
  newCustomersOnly: false,
  startsAt: new Date().toISOString().slice(0, 10),
  endsAt: "",
};
const toCents = (s: string) => (s ? Math.round(Number(s) * 100) : undefined);

export function PromosPage() {
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [f, setF] = useState<typeof empty | null>(null);
  const q = useQuery({
    queryKey: ["promos", page],
    queryFn: () =>
      api.get<PageOf<Promo>>("/admin/promos", { page, pageSize: 25 }),
  });
  const create = useAction(
    (v: typeof empty) =>
      api.post("/admin/promos", {
        code: v.code,
        description: v.description,
        kind: v.kind,
        value: v.kind === "fixed" ? toCents(v.value) : Number(v.value),
        maxDiscountCents: toCents(v.maxDiscount),
        minSpendCents: toCents(v.minSpend),
        maxRedemptions: v.maxRedemptions ? Number(v.maxRedemptions) : undefined,
        perUserLimit: Number(v.perUserLimit || 1),
        newCustomersOnly: v.newCustomersOnly,
        startsAt: new Date(v.startsAt).toISOString(),
        endsAt: v.endsAt
          ? new Date(`${v.endsAt}T23:59:59`).toISOString()
          : undefined,
      }),
    [["promos"]],
    "Promo created",
  );
  const toggle = useAction(
    (p: Promo) => api.patch(`/admin/promos/${p.id}`, { isActive: !p.isActive }),
    [["promos"]],
    (p) => (p.isActive ? `${p.code} paused` : `${p.code} resumed`),
  );
  const confirm = useConfirm();
  const askToggle = async (p: Promo) => {
    if (
      p.isActive &&
      !(await confirm({
        title: `Pause ${p.code}?`,
        message:
          "Customers won’t be able to use this code until you resume it.",
        confirmLabel: "Pause promo",
        danger: true,
      }))
    )
      return;
    toggle.mutate(p);
  };
  const set = (p: Partial<typeof empty>) =>
    setF((x) => (x ? { ...x, ...p } : x));
  return (
    <>
      <PageHead
        label="W9 · Promos & credits"
        title="Promos"
        actions={
          can("promos.manage") && (
            <button className="btn" onClick={() => setF({ ...empty })}>
              New promo
            </button>
          )
        }
      />
      <div
        className="notice"
        style={{ background: "var(--infobg)", color: "var(--info)" }}
      >
        Promos are funded by BLUFORCE — pros always earn their full rate. Give
        credits to a single customer from their page.
      </div>
      <div className="card">
        <State
          loading={q.isLoading}
          error={q.error}
          empty={!q.data?.items.length}
        >
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount</th>
                <th>Rules</th>
                <th>Runs</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {q.data?.items.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.code}</b>
                    <div className="mut">{p.description}</div>
                  </td>
                  <td>
                    {p.kind === "fixed"
                      ? peso(p.value)
                      : `${p.value}%${p.maxDiscountCents ? ` up to ${peso(p.maxDiscountCents)}` : ""}`}
                  </td>
                  <td className="mut">
                    {[
                      p.minSpendCents && `min ${peso(p.minSpendCents)}`,
                      p.newCustomersOnly && "new customers",
                      `${p.perUserLimit}/user`,
                      p.maxRedemptions && `${p.maxRedemptions} total`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </td>
                  <td>
                    {d(p.startsAt)} → {p.endsAt ? d(p.endsAt) : "no end"}
                  </td>
                  <td>
                    <Pill
                      value={p.isActive ? "active" : "hidden"}
                      label={p.isActive ? "Active" : "Paused"}
                    />
                  </td>
                  <td>
                    {can("promos.manage") && (
                      <button className="btn line" onClick={() => askToggle(p)}>
                        {p.isActive ? "Pause" : "Resume"}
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
      </div>
      {f && (
        <Drawer
          title="New promo"
          subtitle="BLUFORCE-funded discount code. Pros always earn their full rate."
          submitLabel="Create promo"
          dirty={JSON.stringify(f) !== JSON.stringify(empty)}
          disabled={
            !/^[A-Za-z0-9-]{3,30}$/.test(f.code) || !(Number(f.value) > 0)
          }
          onClose={() => setF(null)}
          onSubmit={() => create.mutateAsync(f)}
        >
          <Section title="Code">
            <Field label="Code">
              <input
                className="in"
                value={f.code}
                placeholder="e.g. WELCOME100"
                onChange={(e) => set({ code: e.target.value.toUpperCase() })}
              />
            </Field>
            {f.code && !/^[A-Za-z0-9-]{3,30}$/.test(f.code) ? (
              <div className="field-err">
                3–30 characters: letters, numbers and dashes only.
              </div>
            ) : (
              <div className="mut field-hint">
                Customers type this at checkout.
              </div>
            )}
            <Field label="Description">
              <input
                className="in"
                value={f.description}
                placeholder="Shown to customers with the code"
                onChange={(e) => set({ description: e.target.value })}
              />
            </Field>
          </Section>

          <Section title="Discount">
            <div className="two-eq">
              <Field label="Type">
                <select
                  className="in"
                  value={f.kind}
                  onChange={(e) =>
                    set({ kind: e.target.value as "fixed" | "percent" })
                  }
                >
                  <option value="fixed">₱ off</option>
                  <option value="percent">% off</option>
                </select>
              </Field>
              <Field label={f.kind === "fixed" ? "Amount (₱)" : "Percent"}>
                <input
                  className="in"
                  type="number"
                  min={0}
                  value={f.value}
                  onChange={(e) => set({ value: e.target.value })}
                />
              </Field>
            </div>
            <div className="two-eq">
              {f.kind === "percent" && (
                <Field label="Max discount (₱)">
                  <input
                    className="in"
                    type="number"
                    min={0}
                    value={f.maxDiscount}
                    onChange={(e) => set({ maxDiscount: e.target.value })}
                  />
                </Field>
              )}
              <Field label="Min spend (₱)">
                <input
                  className="in"
                  type="number"
                  min={0}
                  value={f.minSpend}
                  onChange={(e) => set({ minSpend: e.target.value })}
                />
              </Field>
            </div>
          </Section>

          <Section title="Limits & schedule">
            <div className="two-eq">
              <Field label="Total uses (blank = unlimited)">
                <input
                  className="in"
                  type="number"
                  min={0}
                  value={f.maxRedemptions}
                  onChange={(e) => set({ maxRedemptions: e.target.value })}
                />
              </Field>
              <Field label="Per customer">
                <input
                  className="in"
                  type="number"
                  min={1}
                  value={f.perUserLimit}
                  onChange={(e) => set({ perUserLimit: e.target.value })}
                />
              </Field>
            </div>
            <div className="two-eq">
              <Field label="Starts">
                <input
                  className="in"
                  type="date"
                  value={f.startsAt}
                  onChange={(e) => set({ startsAt: e.target.value })}
                />
              </Field>
              <Field label="Ends (blank = no end)">
                <input
                  className="in"
                  type="date"
                  value={f.endsAt}
                  onChange={(e) => set({ endsAt: e.target.value })}
                />
              </Field>
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={f.newCustomersOnly}
                onChange={(e) => set({ newCustomersOnly: e.target.checked })}
              />
              <span>New customers only</span>
            </label>
          </Section>
        </Drawer>
      )}
    </>
  );
}
