import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import { useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { currentPosition, reverseGeocode } from "@/hooks/useLocation";
import { useProSettings } from "@/hooks/usePro";
import { Btn, Card, Chip, ErrorNote, Field, In, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const RADII = [3, 5, 10, 15];

/** P7e · Service area (BF-T-Area) — home base + travel radius used by matching. */
export default function Area() {
  const qc = useQueryClient();
  const q = useProSettings();
  const [radius, setRadius] = useState(5); const [label, setLabel] = useState(""); const [pt, setPt] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { const s = q.data; if (!s) return; setRadius(s.travelRadiusKm); setLabel(s.homeBase.label ?? ""); if (s.homeBase.lat != null && s.homeBase.lng != null) setPt({ lat: s.homeBase.lat, lng: s.homeBase.lng }); }, [q.data]);
  async function locate() {
    setLocating(true); setErr(null);
    try { const p = await currentPosition(); if (!p) throw new Error("Allow location access to use where you are."); setPt(p); const g = await reverseGeocode(p.lat, p.lng); if (g?.city) setLabel(g.city); }
    catch (e) { setErr(errorMessage(e)); } finally { setLocating(false); }
  }
  async function save() {
    setBusy(true); setErr(null);
    try {
      let at = pt;
      if (label.trim() && (!at || label.trim() !== (q.data?.homeBase.label ?? ""))) {
        const [g] = await Location.geocodeAsync(`${label.trim()}, Philippines`).catch(() => []);
        if (g) at = { lat: g.latitude, lng: g.longitude };
      }
      if (!at) throw new Error("We couldn’t find that place. Try a city name or use your location.");
      await pro.setHomeBase({ label: label.trim() || undefined, lat: at.lat, lng: at.lng, radiusKm: radius });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["pro-dashboard"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  const size = 90 + radius * 4;
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Service area" titleSize={26} fallback="/pro/me" />
      <View style={{ height: 200, borderRadius: 24, backgroundColor: C.pNav, borderWidth: 1, borderColor: C.p3, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <View style={{ width: size, height: size, borderRadius: 999, borderWidth: 2, borderStyle: "dashed", borderColor: C.volt, backgroundColor: "rgba(215,255,58,.08)", alignItems: "center", justifyContent: "center" }}><Icon name="pin" size={30} color={C.volt} /></View>
      </View>
      <Lbl>How far will you travel?</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{RADII.map((r) => <Chip key={r} label={`${r} km`} on={radius === r} onPress={() => setRadius(r)} />)}</View>
      <Field label="Home base" right={<Tap onPress={locate} disabled={locating}><T s={13} w={800} c={C.volt}>{locating ? "Locating…" : "Use my location"}</T></Tap>}>
        <In value={label} onChangeText={setLabel} placeholder="City or barangay" />
      </Field>
      <Card style={{ padding: 16 }}><T s={14} lh={1.5} c={C.pm}>You’ll get requests within {radius} km of your home base. A bigger area means more jobs, but longer trips.</T></Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save" loading={busy} disabled={!label.trim() && !pt} onPress={save} /></View>
    </Screen>
  );
}
