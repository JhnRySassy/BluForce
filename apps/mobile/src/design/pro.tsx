import type { ReactNode } from "react";
import { ActivityIndicator, Image, View, type StyleProp, type ViewStyle } from "react-native";
import { LogoMark } from "@/components/Logo";
import { Icon, type IconName } from "./Icon";
import { T, Tap } from "./kit";
import { C } from "./tokens";

/** Pro-only pieces of the design (`.ln`, `.need`, dashed upload tiles, BLUFORCE Pro lockup). */

/** `BLUFORCE Pro` lockup (logo + display wordmark, "Pro" in Volt). */
export function ProBrand({ size = 20 }: { size?: number }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <LogoMark size={44 * (size / 20) * 0.8} />
      <T d s={size} c={C.white}>BLUFORCE <T d s={size} c={C.volt}>Pro</T></T>
    </View>
  );
}

/** `BLUFORCE [Pro]` small caps tag from P0. */
export function ProTag() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <T s={12} w={800} ls={0.12} up c={C.pm}>BLUFORCE</T>
      <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, backgroundColor: C.volt }}><T s={12} w={800} ls={0.12} up c={C.night}>Pro</T></View>
    </View>
  );
}

/** `.ln` row inside a `.pc` card: 44px #1F2A4D tile with Volt icon, title + sub, optional chevron. */
export function Ln({ icon, d, title, sub, onPress, last, right, chevron = !!onPress }: { icon?: IconName; d?: string; title: string; sub?: string; onPress?: () => void; last?: boolean; right?: ReactNode; chevron?: boolean }) {
  return (
    <Tap onPress={onPress} a11y={title} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.p2 }}>
      {(icon || d) && <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#1F2A4D", alignItems: "center", justifyContent: "center" }}><Icon name={icon} d={d} size={22} color={C.volt} /></View>}
      <View style={{ flex: 1, gap: 1 }}><T s={15} w={700} c={C.white}>{title}</T>{sub ? <T s={12} lh={1.4} c={C.pm}>{sub}</T> : null}</View>
      {right}
      {chevron && <Icon name="next" size={18} color={C.white} />}
    </Tap>
  );
}

/** `.need` pill (P0 "What you'll need"). */
export function Need({ label }: { label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.p1, borderWidth: 1, borderColor: C.p3 }}>
      <Icon name="check" size={14} color={C.volt} width={3} /><T s={12} w={700} c={C.white}>{label}</T>
    </View>
  );
}

/** Dashed 120px upload tile (#141D38, 1.5px dashed #3A4670). Shows the photo once uploaded. */
export function UploadTile({ icon, title, sub, onPress, busy, uri, done, style }: { icon: IconName; title: string; sub: string; onPress: () => void; busy?: boolean; uri?: string | null; done?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Tap onPress={onPress} disabled={busy} a11y={title} style={[{ minHeight: 120, borderRadius: 22, borderWidth: 1.5, borderStyle: done ? "solid" : "dashed", borderColor: done ? C.volt : "#3A4670", backgroundColor: C.p1, alignItems: "center", justifyContent: "center", gap: 8, overflow: "hidden", padding: 12 }, style]}>
      {uri ? <Image source={{ uri }} style={{ position: "absolute", inset: 0, opacity: 0.35 }} /> : null}
      {busy ? <ActivityIndicator color={C.volt} /> : <Icon name={done ? "check" : icon} size={26} color={done ? C.volt : C.white} width={done ? 3 : 2} />}
      <T s={14} w={800} c={C.white} center>{title}</T>
      <T s={12} w={600} c={done ? C.volt : C.pm} center>{done ? "Added · tap to replace" : sub}</T>
    </Tap>
  );
}

/** Volt check list inside a `.pc` card (photo tips). */
export function Ticks({ items }: { items: string[] }) {
  return (
    <View style={{ padding: 16, gap: 10, borderRadius: 24, backgroundColor: C.p1, borderWidth: 1, borderColor: C.p2 }}>
      {items.map((t) => <View key={t} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}><Icon name="check" size={18} color={C.volt} width={3} /><T s={14} lh={1.5} c={C.white} flex>{t}</T></View>)}
    </View>
  );
}

/** 96px result disc (P1d pending / P1e verified / P1f fix). */
export function Disc({ icon, bg, fg }: { icon: IconName; bg: string; fg: string }) {
  return <View style={{ width: 96, height: 96, borderRadius: 99, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><Icon name={icon} size={44} color={fg} /></View>;
}

/** Pro switch from P7 settings: on = Volt track + Night knob, off = #3A4670 + white knob (52×32). */
export function ProToggle({ on, onPress, a11y }: { on: boolean; onPress: () => void; a11y: string }) {
  return (
    <Tap role="switch" a11y={a11y} onPress={onPress} style={{ width: 52, height: 32, borderRadius: 99, backgroundColor: on ? C.volt : "#3A4670" }}>
      <View style={{ position: "absolute", top: 3, left: on ? 24 : 2, width: 26, height: 26, borderRadius: 99, backgroundColor: on ? C.night : C.white }} />
    </Tap>
  );
}
