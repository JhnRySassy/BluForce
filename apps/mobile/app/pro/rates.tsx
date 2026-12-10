import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { catalog, pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProSettings } from "@/hooks/usePro";
import { pesoWhole } from "@/lib/format";
import { Btn, Card, Chip, ErrorNote, In, Screen, Sheet, T, Top } from "@/design/kit";
import { Ln } from "@/design/pro";
import { C } from "@/design/tokens";

const UNIT: Record<string, string> = { unit: " · per unit", hour: " · per hour", job: "" };

/** P7d · My rates (BF-T-Rates) */
export default function Rates() {
  const qc = useQueryClient();
  const s = useProSettings();
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => catalog.categories() });
  const rules = useQuery({ queryKey: ["rules"], queryFn: () => catalog.rules() });
  const all = useMemo(() => (cats.data ?? []).flatMap((c) => c.services), [cats.data]);
  const [rows, setRows] = useState<{ serviceId: string; name: string; unit: string; peso: string }[]>([]);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (s.data && !rows.length) setRows(s.data.rates.map((r) => ({ serviceId: r.serviceId, name: r.serviceName, unit: r.priceUnit ?? "job", peso: String(Math.round(r.priceCents / 100)) }))); }, [s.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const bps = rules.data?.platformFeeBps ?? 1500;
  const keep = (peso: string) => { const c = Number(peso || 0) * 100; return c - Math.round((c * bps) / 10_000); };
  const free = all.filter((x) => !rows.some((r) => r.serviceId === x.id));
  async function save() {
    setBusy(true); setErr(null);
    try {
      await pro.setRates(rows.filter((r) => Number(r.peso) >= 1).map((r) => ({ serviceId: r.serviceId, priceCents: Number(r.peso) * 100 })));
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}
      overlay={
        <Sheet visible={adding} onClose={() => setAdding(false)}>
          <T d s={24}>Add a service</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {free.slice(0, 24).map((x) => <Chip key={x.id} label={x.name} onPress={() => { setRows([...rows, { serviceId: x.id, name: x.name, unit: x.priceUnit, peso: String(Math.round((x.basePriceCents ?? 50000) / 100)) }]); setAdding(false); }} />)}
            {!free.length && <T s={14} c={C.pm}>You already offer every service.</T>}
          </View>
        </Sheet>
      }>
      <Top title="My rates" titleSize={26} fallback="/pro/me" />
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {rows.map((r, i) => (
          <View key={r.serviceId} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 76, borderBottomWidth: 1, borderBottomColor: C.p2 }}>
            <View style={{ flex: 1 }}><T s={15} w={700}>{r.name}{UNIT[r.unit]}</T><T s={12} c={C.pm}>You earn {pesoWhole(keep(r.peso))} after the {bps / 100}% fee</T></View>
            <View style={{ width: 110 }}>
              <In value={r.peso ? `₱${Number(r.peso).toLocaleString("en-US")}` : ""} onChangeText={(v) => setRows(rows.map((x, j) => (j === i ? { ...x, peso: v.replace(/\D/g, "").slice(0, 6) } : x)))} keyboardType="number-pad" placeholder="₱0" accessibilityLabel={`${r.name} price`}
                box={{ minHeight: 48 }} style={{ minHeight: 44, textAlign: "right", fontFamily: "Manrope_800ExtraBold" }} />
            </View>
          </View>
        ))}
        <Ln d="M12 5v14M5 12h14" title="Add a service" onPress={() => setAdding(true)} last chevron={false} />
      </Card>
      <Card style={{ padding: 16 }}><T s={14} lh={1.5} c={C.pm}>Customers see these as “from” prices. Extra work is always approved by the customer first.</T></Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save" loading={busy} disabled={!rows.length} onPress={save} /></View>
    </Screen>
  );
}
