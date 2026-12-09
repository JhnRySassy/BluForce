import { useEffect, useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CategoryDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { peso } from "@/lib/format";
import { useProSettings } from "@/hooks/useProSettings";
import { Button, Card, ErrorBox, Header, Input, Loading, Row, Screen, Section, Text } from "@/components/ui";
import { palette, space } from "@/theme";

/** P1e / P9 · Services you offer and your price for each (≥ catalog starting price). */
export default function Rates() {
  const qc = useQueryClient();
  const cats = useQuery({ queryKey: ["categories"], queryFn: () => api.get<CategoryDTO[]>("/catalog/categories") });
  const settings = useProSettings();
  const [rates, setRates] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (settings.data) setRates(Object.fromEntries(settings.data.rates.map((r) => [r.serviceId, String(r.priceCents / 100)]))); }, [settings.data]);
  if (cats.isLoading || settings.isLoading) return <Loading />;
  const toggle = (id: string, base: number | null) => setRates((r) => { const n = { ...r }; if (id in n) delete n[id]; else n[id] = base != null ? String(base / 100) : ""; return n; });
  async function save() {
    setBusy(true); setErr(null);
    try {
      const list = Object.entries(rates).map(([serviceId, v]) => ({ serviceId, priceCents: Math.round(Number(v) * 100) }));
      if (list.some((r) => !(r.priceCents >= 100))) throw new Error("Enter a price for every service you selected.");
      await api.put("/pro/rates", { rates: list });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen footer={<Button kind="accent" title={`Save ${Object.keys(rates).length} service(s)`} loading={busy} disabled={!Object.keys(rates).length} onPress={save} />}>
      <Header title="Services & rates" onBack={router.back} />
      <Text muted>Pick what you do. Your price can’t be lower than the BLUFORCE starting price. You keep 85% of the job price.</Text>
      {cats.data?.map((c) => (
        <Section key={c.id} title={c.name}>
          {c.services.map((s) => {
            const on = s.id in rates;
            return (
              <Card key={s.id} onPress={() => toggle(s.id, s.basePriceCents)} style={on && { borderColor: palette.volt, borderWidth: 2 }}>
                <Row justify="space-between"><Text variant="bodyBold" style={{ flex: 1 }}>{s.name}</Text><Text variant="small" muted>{s.basePriceCents != null ? `from ${peso(s.basePriceCents)}` : "you set"}</Text></Row>
                {on && <View style={{ marginTop: space(1) }}><Input placeholder="Your price (₱)" keyboardType="decimal-pad" value={rates[s.id]} onChangeText={(v) => setRates({ ...rates, [s.id]: v })} hint={`per ${s.priceUnit}`} /></View>}
              </Card>
            );
          })}
        </Section>
      ))}
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
