import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { catalog, pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useApplication, useDocUpload, useProSettings } from "@/hooks/usePro";
import { Btn, Card, Chip, ErrorNote, Lbl, Row, Screen, T, Top } from "@/design/kit";
import { UploadTile } from "@/design/pro";
import { Icon } from "@/design/Icon";
import { C, GROUPS, GROUP_ORDER, type GroupKey } from "@/design/tokens";

const YEARS = [{ l: "Under 1", v: 0 }, { l: "1–3", v: 2 }, { l: "3–5", v: 4 }, { l: "5+", v: 6 }];
const TRADE: Record<GroupKey, string> = { aircon: "Aircon", plumbing: "Plumbing", electrical: "Electrical", appliance: "Appliance", auto: "Auto", cleaning: "Cleaning", carpentry: "Carpentry" };
const CHIP_ORDER: GroupKey[] = ["aircon", "plumbing", "electrical", "appliance", "auto", "cleaning", "carpentry"];

/**
 * P1c · Skills & certificates (BF-T-Skills). Picking a trade adds its services at the BLUFORCE
 * starting price (fine-tune later in My rates); certificates and work photos are optional uploads.
 */
export default function Skills() {
  const qc = useQueryClient();
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => catalog.categories() });
  const settings = useProSettings(); const app = useApplication(); const { upload, busy, error } = useDocUpload();
  const [sel, setSel] = useState<GroupKey[]>([]); const [years, setYears] = useState<number | null>(null);
  const [saving, setSaving] = useState(false); const [err, setErr] = useState<string | null>(null);
  const services = useMemo(() => (cats.data ?? []).flatMap((c) => c.services), [cats.data]);
  useEffect(() => {
    if (!settings.data || !cats.data) return;
    const rated = new Set(settings.data.rates.map((r) => r.serviceId));
    setSel(GROUP_ORDER.filter((g) => services.some((s) => s.group === g && rated.has(s.id))));
    setYears(settings.data.yearsExperience);
  }, [settings.data, cats.data, services]);
  const certs = app.data?.documents.filter((d) => d.type === "certificate" && d.status !== "rejected") ?? [];
  const works = app.data?.documents.filter((d) => d.type === "work_photo") ?? [];
  const priced = services.filter((s) => s.group && sel.includes(s.group as GroupKey) && s.basePriceCents != null);
  async function save() {
    setSaving(true); setErr(null);
    try {
      const existing = new Map((settings.data?.rates ?? []).map((r) => [r.serviceId, r.priceCents]));
      await pro.setRates(priced.map((s) => ({ serviceId: s.id, priceCents: existing.get(s.id) ?? s.basePriceCents! })));
      if (years != null) await pro.updateProfile({ yearsExperience: years });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setSaving(false); }
  }
  const yearOn = (v: number) => years != null && (v === 0 ? years < 1 : v === 2 ? years >= 1 && years < 3 : v === 4 ? years >= 3 && years < 5 : years >= 5);
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Skills & certificates" titleSize={26} sub="Step 3 of 3" fallback="/pro/verify" />
      <Lbl>What do you do?</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {CHIP_ORDER.map((g) => <Chip key={g} label={TRADE[g]} on={sel.includes(g)} onPress={() => setSel(sel.includes(g) ? sel.filter((x) => x !== g) : [...sel, g])} />)}
      </View>
      <Lbl>Years of experience</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{YEARS.map((y) => <Chip key={y.l} label={y.l} on={yearOn(y.v)} onPress={() => setYears(y.v)} />)}</View>
      <Lbl>Certificates</Lbl>
      {certs.map((c, i) => (
        <Card key={c.id} style={{ padding: 14 }}>
          <Row>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center", flex: 1 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#1F2A4D", alignItems: "center", justifyContent: "center" }}><Icon name="doc" size={22} color={C.volt} /></View>
              <View style={{ flex: 1 }}><T s={14} w={700}>{i === 0 ? "TESDA NC II" : `Certificate ${i + 1}`}</T><T s={12} c={C.pm}>{sel[0] ? `${GROUPS[sel[0]].name} work` : "Trade certificate"}</T></View>
            </View>
            <T s={12} w={800} c={c.status === "approved" ? C.pGreen : C.pGreen}>{c.status === "approved" ? "APPROVED" : "ADDED"}</T>
          </Row>
        </Card>
      ))}
      <UploadTile icon="plus" title={certs.length ? "Add another certificate" : "Add a certificate"} sub="Optional · photo or PDF" busy={busy === "certificate"} onPress={() => upload("certificate")} />
      <UploadTile icon="photo" title="Photos of your work" sub={works.length ? `${works.length} of 6 added · tap to add more` : "Optional · up to 6"} busy={busy === "work_photo"} onPress={() => works.length < 6 && upload("work_photo")} />
      {(error || err) && <ErrorNote message={(error || err)!} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save and continue" loading={saving} disabled={!sel.length} onPress={save} /></View>
    </Screen>
  );
}
