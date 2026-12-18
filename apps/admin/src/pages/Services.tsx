import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { peso } from "../lib/format";
import type { Area, Category, ServiceDTO } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Chips,
  Drawer,
  Empty,
  Field,
  PageHead,
  Pill,
  Section,
  SearchInput,
  State,
  useAction,
} from "../components/ui";
import { useConfirm } from "../components/feedback";

type Draft = {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  inclusions: string;
  checklist: string[];
  basePrice: string;
  priceUnit: "job" | "unit" | "hour";
  estDuration: string;
  isActive: boolean;
};
const blank = (categoryId = ""): Draft => ({
  categoryId,
  name: "",
  description: "",
  inclusions: "",
  checklist: [],
  basePrice: "",
  priceUnit: "job",
  estDuration: "",
  isActive: true,
});

/** One input per checklist item: Enter adds a row, ↑/↓ reorder, ✕ removes. */
function ChecklistEditor({
  items,
  onChange,
}: {
  items: string[];
  onChange: (next: string[]) => void;
}) {
  const setAt = (i: number, v: string) =>
    onChange(items.map((x, j) => (j === i ? v : x)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  const add = (focusAfter = true) => {
    if (items.length >= 20) return;
    onChange([...items, ""]);
    if (focusAfter)
      setTimeout(() => {
        const ins =
          document.querySelectorAll<HTMLInputElement>(".cl-row input");
        ins[ins.length - 1]?.focus();
      }, 0);
  };
  return (
    <div className="cl">
      {items.length === 0 && (
        <div className="cl-empty mut">
          No checklist yet. Pros will see a generic one until you add items.
        </div>
      )}
      {items.map((it, i) => (
        <div key={i} className="cl-row">
          <span className="cl-n">{i + 1}</span>
          <input
            className="in"
            value={it}
            maxLength={120}
            placeholder="e.g. Drain line flushed"
            onChange={(e) => setAt(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <button
            type="button"
            className="icon-btn"
            aria-label="Move up"
            disabled={i === 0}
            onClick={() => move(i, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Move down"
            disabled={i === items.length - 1}
            onClick={() => move(i, 1)}
          >
            ↓
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Remove item"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            ✕
          </button>
        </div>
      ))}
      <div>
        <button
          type="button"
          className="btn line"
          disabled={items.length >= 20}
          onClick={() => add()}
        >
          + Add item
        </button>
        <span className="mut" style={{ marginLeft: 10, fontSize: 12 }}>
          {items.length}/20
        </span>
      </div>
    </div>
  );
}

export function ServicesPage() {
  const { can } = useAuth();
  const edit = can("catalog.edit");
  const services = useQuery({
    queryKey: ["services"],
    queryFn: () => api.get<ServiceDTO[]>("/admin/services"),
  });
  const cats = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.get<Category[]>("/admin/categories"),
  });
  const areas = useQuery({
    queryKey: ["areas"],
    queryFn: () => api.get<Area[]>("/admin/areas"),
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [search, setSearch] = useState("");
  const [view, setView] = useState<"all" | "live" | "hidden" | "nochecklist">(
    "all",
  );
  const [initial, setInitial] = useState("");
  const confirm = useConfirm();
  const open = (d: Draft) => {
    setDraft(d);
    setInitial(JSON.stringify(d));
  };
  const save = useAction(
    (d: Draft) => {
      const body = {
        categoryId: d.categoryId,
        name: d.name,
        description: d.description,
        inclusions: d.inclusions
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        checklist: d.checklist.map((s) => s.trim()).filter(Boolean),
        basePriceCents: d.basePrice
          ? Math.round(Number(d.basePrice) * 100)
          : null,
        priceUnit: d.priceUnit,
        estDuration: d.estDuration,
        isActive: d.isActive,
      };
      return d.id
        ? api.patch(`/admin/services/${d.id}`, body)
        : api.post("/admin/services", body);
    },
    [["services"]],
    (d) => (d.id ? "Service updated" : "Service created"),
  );
  const toggleService = useAction(
    (s: ServiceDTO) =>
      api.patch(`/admin/services/${s.id}`, { isActive: !s.isActive }),
    [["services"]],
    (s) => (s.isActive ? "Service hidden" : "Service is live again"),
  );
  const askToggleService = async (s: ServiceDTO) => {
    if (
      s.isActive &&
      !(await confirm({
        title: `Hide “${s.name}”?`,
        message:
          "Customers won’t be able to book it until you show it again. Existing bookings aren’t affected.",
        confirmLabel: "Hide service",
        danger: true,
      }))
    )
      return;
    toggleService.mutate(s);
  };
  const toggleArea = useAction(
    (a: Area) => api.patch(`/admin/areas/${a.id}`, { isActive: !a.isActive }),
    [["areas"]],
    (a) => (a.isActive ? "Area closed" : "Area opened"),
  );
  const askToggleArea = async (a: Area) => {
    if (
      a.isActive &&
      !(await confirm({
        title: `Close ${a.name}?`,
        message:
          "New bookings won’t be accepted in this area until it’s opened again.",
        confirmLabel: "Close area",
        danger: true,
      }))
    )
      return;
    toggleArea.mutate(a);
  };
  const all = services.data ?? [];
  const matches = (s: ServiceDTO) =>
    (view === "all" ||
      (view === "live" && s.isActive) ||
      (view === "hidden" && !s.isActive) ||
      (view === "nochecklist" && !s.checklist?.length)) &&
    (!search.trim() ||
      s.name.toLowerCase().includes(search.trim().toLowerCase()));
  const shownCount = all.filter(matches).length;
  const set = (p: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...p } : d));
  return (
    <>
      <PageHead
        label="W8 · Services & areas"
        title="Catalog"
        actions={
          edit && (
            <button
              className="btn"
              onClick={() => open(blank(cats.data?.[0]?.id))}
            >
              New service
            </button>
          )
        }
      />
      <State
        loading={services.isLoading || cats.isLoading}
        error={services.error ?? cats.error}
      >
        <div className="toolbar">
          <Chips
            value={view}
            onChange={setView}
            options={[
              { value: "all", label: "All", count: all.length },
              {
                value: "live",
                label: "Live",
                count: all.filter((s) => s.isActive).length,
              },
              {
                value: "hidden",
                label: "Hidden",
                count: all.filter((s) => !s.isActive).length,
              },
              {
                value: "nochecklist",
                label: "No checklist",
                count: all.filter((s) => !s.checklist?.length).length,
              },
            ]}
          />
          <div className="spacer" style={{ flex: "1 1 240px", maxWidth: 300 }}>
            <SearchInput
              value={search}
              placeholder="Search services"
              width={300}
              onChange={setSearch}
            />
          </div>
        </div>
        {shownCount === 0 && (
          <div className="card">
            <Empty
              title="No services match"
              hint="Try a different filter or search."
            />
          </div>
        )}
        {cats.data?.map((c) =>
          all.some((s) => s.categoryId === c.id && matches(s)) ? (
            <div key={c.id} className="card">
              <h2 style={{ marginBottom: 8 }}>{c.name}</h2>
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Starting price</th>
                    <th>Duration</th>
                    <th>Checklist</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {services.data
                    ?.filter((s) => s.categoryId === c.id && matches(s))
                    .map((s) => (
                      <tr key={s.id}>
                        <td style={{ fontWeight: 800 }}>{s.name}</td>
                        <td>
                          {s.basePriceCents == null
                            ? "Pro sets price"
                            : `${peso(s.basePriceCents)} / ${s.priceUnit}`}
                        </td>
                        <td>{s.estDuration || "—"}</td>
                        <td>
                          {s.checklist?.length ? (
                            <Pill
                              value="active"
                              label={`${s.checklist.length} items`}
                            />
                          ) : (
                            <Pill value="pending" label="Not set" />
                          )}
                        </td>
                        <td>
                          <Pill
                            value={s.isActive ? "active" : "hidden"}
                            label={s.isActive ? "Live" : "Hidden"}
                          />
                        </td>
                        <td>
                          {edit && (
                            <div className="row">
                              <button
                                className="btn line sm"
                                onClick={() =>
                                  open({
                                    id: s.id,
                                    categoryId: s.categoryId,
                                    name: s.name,
                                    description: s.description,
                                    inclusions: s.inclusions.join("\n"),
                                    checklist: [...(s.checklist ?? [])],
                                    basePrice:
                                      s.basePriceCents == null
                                        ? ""
                                        : String(s.basePriceCents / 100),
                                    priceUnit: s.priceUnit,
                                    estDuration: s.estDuration,
                                    isActive: s.isActive,
                                  })
                                }
                              >
                                Edit
                              </button>
                              <button
                                className="btn ghost sm"
                                onClick={() => askToggleService(s)}
                              >
                                {s.isActive ? "Hide" : "Show"}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : null,
        )}
      </State>
      <div className="card">
        <h2 style={{ marginBottom: 8 }}>Service areas</h2>
        <State loading={areas.isLoading} error={areas.error}>
          <table>
            <thead>
              <tr>
                <th>Area</th>
                <th>City</th>
                <th>Radius</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {areas.data?.map((a) => (
                <tr key={a.id}>
                  <td style={{ fontWeight: 800 }}>{a.name}</td>
                  <td>{a.city}</td>
                  <td>{a.radiusKm} km</td>
                  <td>
                    <Pill
                      value={a.isActive ? "active" : "hidden"}
                      label={a.isActive ? "Open" : "Closed"}
                    />
                  </td>
                  <td>
                    {edit && (
                      <button
                        className="btn line"
                        onClick={() => askToggleArea(a)}
                      >
                        {a.isActive ? "Close" : "Open"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </State>
      </div>
      {draft && (
        <Drawer
          title={draft.id ? "Edit service" : "New service"}
          subtitle={draft.id ? draft.name : "Add a service customers can book"}
          submitLabel={draft.id ? "Save changes" : "Create service"}
          dirty={JSON.stringify(draft) !== initial}
          disabled={draft.name.trim().length < 2 || !draft.categoryId}
          onClose={() => setDraft(null)}
          onSubmit={async () => {
            await save.mutateAsync(draft);
          }}
        >
          <Section title="Basics">
            <Field label="Category">
              <select
                className="in"
                value={draft.categoryId}
                onChange={(e) => set({ categoryId: e.target.value })}
              >
                {cats.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Name">
              <input
                className="in"
                value={draft.name}
                onChange={(e) => set({ name: e.target.value })}
              />
            </Field>
            <Field label="Description">
              <textarea
                className="in"
                rows={2}
                value={draft.description}
                onChange={(e) => set({ description: e.target.value })}
              />
            </Field>
          </Section>

          <Section
            title="Customer-facing"
            hint="What customers see on the service page before they book."
          >
            <Field label="What’s included (one per line)">
              <textarea
                className="in"
                rows={3}
                value={draft.inclusions}
                onChange={(e) => set({ inclusions: e.target.value })}
              />
            </Field>
            <div className="two">
              <Field label="Starting price (₱, blank = pro sets)">
                <input
                  className="in"
                  type="number"
                  min={0}
                  value={draft.basePrice}
                  onChange={(e) => set({ basePrice: e.target.value })}
                />
              </Field>
              <Field label="Per">
                <select
                  className="in"
                  value={draft.priceUnit}
                  onChange={(e) =>
                    set({ priceUnit: e.target.value as Draft["priceUnit"] })
                  }
                >
                  <option value="job">job</option>
                  <option value="unit">unit</option>
                  <option value="hour">hour</option>
                </select>
              </Field>
            </div>
            <Field label="Typical duration">
              <input
                className="in"
                placeholder="1–2 hrs"
                value={draft.estDuration}
                onChange={(e) => set({ estDuration: e.target.value })}
              />
            </Field>
          </Section>

          <Section
            title="Completion checklist"
            hint="The pro confirms each item when finishing the job, and the customer reviews it. Keep items short and checkable."
          >
            <ChecklistEditor
              items={draft.checklist}
              onChange={(checklist) => set({ checklist })}
            />
          </Section>
        </Drawer>
      )}
    </>
  );
}
