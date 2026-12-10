import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { peso } from "../lib/format";
import type { Area, Category, ServiceDTO } from "../lib/types";
import { useAuth } from "../auth/AuthProvider";
import {
  Field,
  Modal,
  PageHead,
  Pill,
  State,
  useAction,
} from "../components/ui";

type Draft = {
  id?: string;
  categoryId: string;
  name: string;
  description: string;
  inclusions: string;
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
  basePrice: "",
  priceUnit: "job",
  estDuration: "",
  isActive: true,
});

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
  );
  const toggleService = useAction(
    (s: ServiceDTO) =>
      api.patch(`/admin/services/${s.id}`, { isActive: !s.isActive }),
    [["services"]],
  );
  const toggleArea = useAction(
    (a: Area) => api.patch(`/admin/areas/${a.id}`, { isActive: !a.isActive }),
    [["areas"]],
  );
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
              onClick={() => setDraft(blank(cats.data?.[0]?.id))}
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
        {cats.data?.map((c) => (
          <div key={c.id} className="card">
            <h2 style={{ marginBottom: 8 }}>{c.name}</h2>
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Starting price</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {services.data
                  ?.filter((s) => s.categoryId === c.id)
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
                        <Pill
                          value={s.isActive ? "active" : "hidden"}
                          label={s.isActive ? "Live" : "Hidden"}
                        />
                      </td>
                      <td>
                        {edit && (
                          <div className="row">
                            <button
                              className="btn line"
                              onClick={() =>
                                setDraft({
                                  id: s.id,
                                  categoryId: s.categoryId,
                                  name: s.name,
                                  description: s.description,
                                  inclusions: s.inclusions.join("\n"),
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
                              className="btn line"
                              onClick={() => toggleService.mutate(s)}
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
        ))}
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
                        onClick={() => toggleArea.mutate(a)}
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
        <Modal
          title={draft.id ? "Edit service" : "New service"}
          submitLabel="Save"
          disabled={draft.name.trim().length < 2 || !draft.categoryId}
          onClose={() => setDraft(null)}
          onSubmit={() => save.mutateAsync(draft)}
        >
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
          <Field label="What’s included (one per line)">
            <textarea
              className="in"
              rows={3}
              value={draft.inclusions}
              onChange={(e) => set({ inclusions: e.target.value })}
            />
          </Field>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <Field label="Starting price (₱, blank = pro sets)">
              <input
                className="in"
                type="number"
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
        </Modal>
      )}
    </>
  );
}
