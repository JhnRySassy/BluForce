import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, type Href } from "expo-router";
import { currentPosition, reverseGeocode } from "@/hooks/useLocation";
import { errorMessage } from "@/lib/api";
import { catalog } from "@/services";
import { Btn, Circle, ErrorNote, H, In, Screen, T, Tap, goBack } from "@/design/kit";
import { MapArt, MapPin } from "@/design/MapArt";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

export interface PickedAddress { line1: string; city: string; lat: number; lng: number; area: string | null }

/**
 * A6 · Where do you need help? (BF-Location). Finds the phone's position, shows the address in the
 * card, checks service-area coverage and sends uncovered addresses to A6b (BF-NoCoverage).
 */
export function LocationPicker({ onConfirm, back = "/", busy }: { onConfirm: (a: PickedAddress) => Promise<void> | void; back?: Href; busy?: boolean }) {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [line1, setLine1] = useState(""); const [city, setCity] = useState("");
  const [editing, setEditing] = useState(false);
  const [locating, setLocating] = useState(false); const [err, setErr] = useState<string | null>(null);

  async function locate() {
    setLocating(true); setErr(null);
    try {
      const p = await currentPosition();
      if (!p) { setErr("Location is off. Allow it in Settings, or type your address."); setEditing(true); return; }
      setPos(p);
      const g = await reverseGeocode(p.lat, p.lng).catch(() => null);
      if (g) { setLine1(g.line1); setCity(g.city); }
    } catch (e) { setErr(errorMessage(e)); } finally { setLocating(false); }
  }
  useEffect(() => { void locate(); }, []);

  async function use() {
    if (!pos) { await locate(); return; }
    setErr(null);
    try {
      const c = await catalog.coverage(pos);
      if (!c.covered) { router.push({ pathname: "/no-coverage", params: { lat: String(pos.lat), lng: String(pos.lng) } }); return; }
      await onConfirm({ line1: line1.trim() || "Pinned location", city: city.trim(), lat: pos.lat, lng: pos.lng, area: c.area });
    } catch (e) { setErr(errorMessage(e)); }
  }

  return (
    <Screen pad={0} gap={0} bg={C.chalk} edges={["left", "right"]}>
      <View style={{ height: 470 }}>
        <MapArt height={470} />
        <View style={{ position: "absolute", left: 20, top: 56, right: 20 }}><Circle onPress={() => goBack(back)} /></View>
        <View style={{ position: "absolute", left: 157, top: 180 }}><MapPin /></View>
      </View>
      <View style={{ marginTop: -32, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.white, paddingTop: 26, paddingHorizontal: 24, paddingBottom: 32, gap: 16, flexGrow: 1 }}>
        <H s={30} lh={1.05}>Where do you need help?</H>
        {editing ? (
          <View style={{ gap: 10 }}>
            <In value={line1} onChangeText={setLine1} placeholder="Unit, building, street" accessibilityLabel="Unit, building, street" />
            <In value={city} onChangeText={setCity} placeholder="City" accessibilityLabel="City" />
          </View>
        ) : (
          <Tap a11y="Edit address" onPress={() => setEditing(true)} style={{ flexDirection: "row", gap: 12, padding: 14, borderRadius: 18, backgroundColor: C.chalk }}>
            <Icon name="pinRing" size={22} color={C.blue} />
            <View style={{ gap: 2, flex: 1 }}>
              <T s={15} w={700}>{line1 || (locating ? "Finding your location…" : "Tap to type your address")}</T>
              {city ? <T s={13} mut>{city}</T> : null}
            </View>
          </Tap>
        )}
        {err && <ErrorNote message={err} />}
        <Btn title="Use this address" loading={busy} disabled={!pos && !locating ? false : locating} onPress={use} />
        <Btn kind="line" title="Use my current location" icon={<Icon name="send" size={18} color={C.night} />} loading={locating} onPress={locate} />
        <T s={12} mut center>Location is only used to match nearby pros.</T>
      </View>
    </Screen>
  );
}
