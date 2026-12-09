import { useEffect, useState } from "react";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { useProSettings } from "@/hooks/useProSettings";
import { Button, Chip, ErrorBox, Header, Loading, Row, Screen, Text } from "@/components/ui";

/** P9b · Areas you work in */
export default function Areas() {
  const qc = useQueryClient(); const s = useProSettings();
  const [sel, setSel] = useState<string[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (s.data) setSel(s.data.areas.filter((a) => a.selected).map((a) => a.id)); }, [s.data]);
  if (s.isLoading) return <Loading />;
  async function save() {
    setBusy(true); setErr(null);
    try { await api.put("/pro/areas", { areaIds: sel }); await qc.invalidateQueries({ queryKey: ["pro-settings"] }); router.back(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen footer={<Button kind="accent" title="Save areas" loading={busy} disabled={!sel.length} onPress={save} />}>
      <Header title="Work areas" onBack={router.back} />
      <Text muted>You’ll only get offers in these areas.</Text>
      <Row gap={2} style={{ flexWrap: "wrap" }}>{s.data?.areas.map((a) => <Chip key={a.id} label={a.name} selected={sel.includes(a.id)} onPress={() => setSel(sel.includes(a.id) ? sel.filter((x) => x !== a.id) : [...sel, a.id])} />)}</Row>
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
