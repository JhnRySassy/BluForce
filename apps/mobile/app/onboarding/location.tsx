import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, errorMessage } from "@/lib/api";
import { currentPosition, reverseGeocode } from "@/hooks/useLocation";
import { useOnboarding } from "@/providers/OnboardingContext";
import { Button, ErrorBox, Header, Input, Notice, Row, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

/** A5 · Where do you need help? (design: BF-Location, with BF-NoCoverage state) */
export default function LocationStep() {
  const { finish } = useOnboarding();
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [line1, setLine1] = useState(""); const [city, setCity] = useState("");
  const [covered, setCovered] = useState<{ ok: boolean; area: string | null } | null>(null);
  const [busy, setBusy] = useState<"locate" | "save" | null>(null); const [err, setErr] = useState<string | null>(null);

  async function locate() {
    setBusy("locate"); setErr(null);
    try {
      const p = await currentPosition();
      if (!p) { setErr("Location is off. Allow it, or skip and add an address later."); return; }
      setPos(p);
      const g = await reverseGeocode(p.lat, p.lng).catch(() => null);
      if (g) { setLine1(g.line1); setCity(g.city); }
      const c = await api.get<{ covered: boolean; area: string | null }>("/catalog/coverage", p);
      setCovered({ ok: c.covered, area: c.area });
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(null); }
  }
  useEffect(() => { void locate(); }, []);

  async function save(withAddress: boolean) {
    setBusy("save"); setErr(null);
    try {
      if (withAddress && pos) await api.post("/me/addresses", { label: "Home", line1: line1.trim(), city: city.trim(), lat: pos.lat, lng: pos.lng, isDefault: true });
      await finish();
    } catch (e) { setErr(errorMessage(e)); setBusy(null); }
  }

  return (
    <Screen bg={palette.cream} style={{ paddingTop: space(5), gap: space(5) }}>
      <Row justify="space-between"><Header onBack={router.back} /><Text variant="label">3 / 3</Text></Row>
      <View style={{ height: 220, borderRadius: 28, backgroundColor: "#DDE3F5", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: palette.blue, alignItems: "center", justifyContent: "center", borderWidth: 6, borderColor: "rgba(26,46,148,.25)" }}>
          <Ionicons name="location" size={28} color={palette.white} />
        </View>
      </View>
      <Text style={{ fontFamily: fonts.display, fontSize: 32, lineHeight: 34, letterSpacing: -1 }}>Where do you need help?</Text>
      {pos ? (
        <>
          <Input label="House / unit, street, barangay" value={line1} onChangeText={setLine1} />
          <Input label="City" value={city} onChangeText={setCity} />
          {covered && (covered.ok
            ? <Notice tone="ok">{`Great — BLUFORCE pros cover ${covered.area}.`}</Notice>
            : <Notice tone="warn">We’re not in this area yet. You can still sign up — we’ll notify you when pros are available near you.</Notice>)}
          <Button title="Use this address" loading={busy === "save"} disabled={line1.trim().length < 3 || city.trim().length < 2} onPress={() => save(true)} />
        </>
      ) : <Text muted>{busy === "locate" ? "Finding your location…" : "We use your location to match nearby pros."}</Text>}
      <Button kind="outline" title={pos ? "Update to my current location" : "Use my current location"} loading={busy === "locate"} onPress={locate} icon={<Ionicons name="navigate-outline" size={18} color={palette.navy} />} />
      <Button kind="ghost" title="Skip — I’ll add an address later" disabled={busy === "save"} onPress={() => save(false)} />
      {err && <ErrorBox message={err} />}
      <Text variant="small" muted style={{ textAlign: "center" }}>Location is only used to match nearby pros.</Text>
    </Screen>
  );
}
