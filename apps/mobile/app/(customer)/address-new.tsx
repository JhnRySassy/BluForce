import { useState } from "react";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { currentPosition, reverseGeocode } from "@/hooks/useLocation";
import { Button, Chip, ErrorBox, Header, Input, Notice, Row, Screen, Text } from "@/components/ui";

/** Add an address using the phone's location; the API checks service-area coverage. */
export default function NewAddress() {
  const qc = useQueryClient();
  const [label, setLabel] = useState("Home"); const [line1, setLine1] = useState(""); const [city, setCity] = useState(""); const [notes, setNotes] = useState("");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null); const [coverage, setCoverage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function locate() {
    setBusy(true); setErr(null);
    try {
      const p = await currentPosition();
      if (!p) { setErr("Allow location access so we can pin your address."); return; }
      setPos(p);
      const geo = await reverseGeocode(p.lat, p.lng);
      if (geo) { setLine1((l) => l || geo.line1); setCity((c) => c || geo.city); }
      const cov = await api.get<{ covered: boolean; area: string | null }>("/catalog/coverage", p);
      setCoverage(cov.covered ? `Great — we serve ${cov.area}.` : "We’re not in this area yet.");
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  async function save() {
    if (!pos) return;
    setBusy(true); setErr(null);
    try {
      await api.post("/me/addresses", { label, line1: line1.trim(), city: city.trim(), lat: pos.lat, lng: pos.lng, notes: notes.trim() || undefined });
      await qc.invalidateQueries({ queryKey: ["addresses"] });
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen footer={<Button title="Save address" loading={busy} disabled={!pos || line1.trim().length < 3 || city.trim().length < 2} onPress={save} />}>
      <Header title="New address" onBack={router.back} />
      <Button kind="outline" title={pos ? "Update pin to my location" : "Use my current location"} loading={busy && !pos} onPress={locate} />
      {coverage && <Notice tone={coverage.startsWith("Great") ? "ok" : "warn"}>{coverage}</Notice>}
      <Text variant="label">Label</Text>
      <Row gap={2}>{["Home", "Work", "Other"].map((l) => <Chip key={l} label={l} selected={label === l} onPress={() => setLabel(l)} />)}</Row>
      <Input label="House / unit, street, barangay" value={line1} onChangeText={setLine1} />
      <Input label="City" value={city} onChangeText={setCity} />
      <Input label="Notes for the pro (optional)" value={notes} onChangeText={setNotes} placeholder="Gate code, landmark, parking" />
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
