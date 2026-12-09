import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CategoryDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { useApplication } from "@/hooks/useApplication";
import { useProSettings } from "@/hooks/useProSettings";
import { useDocUpload } from "@/hooks/useDocUpload";
import { IconTile, PButton, PCard, PChip, PError, PLabel, PMut, PScreen, PText, PTop, UploadTile } from "@/components/pro";
import { palette } from "@/theme";

const YEARS = [{ l: "Under 1", v: 0 }, { l: "1–3", v: 2 }, { l: "3–5", v: 4 }, { l: "5+", v: 6 }];

/**
 * P1c · Skills & certificates (design: BF-T-Skills).
 * Picking a trade adds all its services at the BLUFORCE starting price; fine-tune prices later in My rates.
 */
export default function Skills() {
  const qc = useQueryClient();
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get<CategoryDTO[]>("/catalog/categories") });
  const settings = useProSettings(); const app = useApplication(); const { upload, busy, error } = useDocUpload();
  const [sel, setSel] = useState<string[]>([]); const [years, setYears] = useState<number | null>(null);
  const [saving, setSaving] = useState(false); const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!cats.data || !settings.data) return;
    const rated = new Set(settings.data.rates.map((r) => r.serviceId));
    setSel(cats.data.filter((c) => c.services.some((s) => rated.has(s.id))).map((c) => c.id));
    setYears(settings.data.yearsExperience);
  }, [cats.data, settings.data]);

  const certs = app.data?.documents.filter((d) => d.type === "certificate") ?? [];
  const priced = useMemo(() => (cats.data ?? []).filter((c) => sel.includes(c.id)).flatMap((c) => c.services.filter((s) => s.basePriceCents != null)), [cats.data, sel]);

  async function save() {
    setSaving(true); setErr(null);
    try {
      const existing = new Map((settings.data?.rates ?? []).map((r) => [r.serviceId, r.priceCents]));
      await api.put("/pro/rates", { rates: priced.map((s) => ({ serviceId: s.id, priceCents: existing.get(s.id) ?? s.basePriceCents! })) });
      if (years != null) await api.patch("/pro/profile", { yearsExperience: years });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setSaving(false); }
  }

  const yearChip = (v: number) => years != null && (v === 0 ? years < 1 : v === 2 ? years >= 1 && years < 3 : v === 4 ? years >= 3 && years < 5 : years >= 5);
  return (
    <PScreen footer={<PButton title="Save and continue" loading={saving} disabled={!sel.length || !certs.length} onPress={save} />}>
      <PTop title="Skills & certificates" sub="Step 3 of 3" fallback="/pro/verify" />
      <PLabel>What do you do?</PLabel>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {cats.data?.map((c) => <PChip key={c.id} label={c.name} on={sel.includes(c.id)} onPress={() => setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id])} />)}
      </View>
      {sel.length > 0 && <PMut size={12}>{priced.length} services at the BLUFORCE starting price. You can change your prices later in My rates.</PMut>}
      <PLabel>Years of experience</PLabel>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{YEARS.map((y) => <PChip key={y.l} label={y.l} on={yearChip(y.v)} onPress={() => setYears(y.v)} />)}</View>
      <PLabel>Certificates</PLabel>
      {certs.map((c, i) => (
        <PCard key={c.id} style={{ padding: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><IconTile icon="ribbon-outline" size={40} /><View><PText weight="bold">Certificate {i + 1}</PText><PMut size={12}>{c.status === "rejected" ? c.note ?? "Needs a clearer copy" : "TESDA NC or equivalent"}</PMut></View></View>
          <PText size={12} weight="xbold" color={c.status === "rejected" ? "#FF8A8F" : c.status === "approved" ? "#4ADE80" : palette.volt}>{c.status === "rejected" ? "FIX" : c.status === "approved" ? "APPROVED" : "ADDED"}</PText>
        </PCard>
      ))}
      <UploadTile icon="add-circle-outline" title={certs.length ? "Add another certificate" : "Add a certificate"} sub="TESDA NC II or equivalent · photo or PDF" busy={busy === "certificate"} onPress={() => upload("certificate")} />
      {(error || err) && <PError message={(error || err)!} />}
    </PScreen>
  );
}
