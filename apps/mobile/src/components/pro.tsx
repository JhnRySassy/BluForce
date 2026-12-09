import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text as RNText, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { fonts, palette, space } from "@/theme";

/** Pro design-system pieces from the design file (dark navy cards, volt accents). */
type Icon = React.ComponentProps<typeof Ionicons>["name"];

export function PCard({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const s = [{ backgroundColor: palette.navy2, borderWidth: 1, borderColor: palette.navy3, borderRadius: 24 }, style];
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85 }]}>{children}</Pressable> : <View style={s}>{children}</View>;
}

export function PText({ children, size = 15, weight = "body", color = palette.white, style, lines }: { children: ReactNode; size?: number; weight?: "body" | "bold" | "xbold" | "display"; color?: string; style?: object; lines?: number }) {
  const fam = weight === "display" ? fonts.display : weight === "xbold" ? fonts.bodyXBold : weight === "bold" ? fonts.bodyBold : fonts.body;
  return <RNText numberOfLines={lines} style={[{ fontFamily: fam, fontSize: size, color, lineHeight: weight === "display" ? size * 1.08 : size * 1.45, letterSpacing: weight === "display" ? -size * 0.03 : 0 }, style]}>{children}</RNText>;
}
export const PMut = ({ children, size = 13, style }: { children: ReactNode; size?: number; style?: object }) => <PText size={size} color={palette.proMut} style={style}>{children}</PText>;
export const PLabel = ({ children }: { children: ReactNode }) => <RNText style={{ fontFamily: fonts.bodyXBold, fontSize: 11, letterSpacing: 1.3, textTransform: "uppercase", color: palette.proMut }}>{children}</RNText>;

export function PBack({ onPress, fallback = "/pro" }: { onPress?: () => void; fallback?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={10}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace(fallback as never)))}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: palette.navy2, borderWidth: 1, borderColor: palette.navy3, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name="chevron-back" size={20} color={palette.white} />
    </Pressable>
  );
}

/** Back button + title + optional subtitle (design `.top`). */
export function PTop({ title, sub, right, onBack, fallback }: { title?: string; sub?: string; right?: ReactNode; onBack?: () => void; fallback?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), minHeight: 48 }}>
      <PBack onPress={onBack} fallback={fallback} />
      <View style={{ flex: 1 }}>
        {title && <PText size={26} weight="display">{title}</PText>}
        {sub && <PMut size={12}>{sub}</PMut>}
      </View>
      {right}
    </View>
  );
}

type BtnKind = "volt" | "line" | "ghost";
export function PButton({ title, onPress, kind = "volt", loading, disabled, icon, style }: { title: string; onPress?: () => void; kind?: BtnKind; loading?: boolean; disabled?: boolean; icon?: Icon; style?: StyleProp<ViewStyle> }) {
  const bg = kind === "volt" ? palette.volt : "transparent"; const fg = kind === "volt" ? palette.navy : kind === "ghost" ? palette.proMut : palette.white;
  const off = disabled || loading;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [{ minHeight: kind === "ghost" ? 44 : 56, borderRadius: 999, paddingHorizontal: 22, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", backgroundColor: off && kind === "volt" ? palette.navy4 : bg, borderWidth: kind === "line" ? 1.5 : 0, borderColor: palette.navy4, opacity: pressed ? 0.88 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>
        <RNText style={{ fontFamily: kind === "ghost" ? fonts.bodyBold : fonts.bodyXBold, fontSize: kind === "ghost" ? 14 : 16, color: off && kind === "volt" ? palette.proMut : fg }}>{title}</RNText>
        {icon && <Ionicons name={icon} size={20} color={off && kind === "volt" ? palette.proMut : fg} />}
      </>}
    </Pressable>
  );
}

/** Rounded icon tile (design: 40–48px square, 12–16 radius). */
export function IconTile({ icon, bg = palette.navy5, fg = palette.volt, size = 44 }: { icon: Icon; bg?: string; fg?: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><Ionicons name={icon} size={size * 0.48} color={fg} /></View>;
}

/** Dashed upload tile (design: Front / Back / Selfie / Upload NBI). */
export function UploadTile({ icon, title, sub, done, busy, onPress, style }: { icon: Icon; title: string; sub: string; done?: boolean; busy?: boolean; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={busy}
      style={({ pressed }) => [{ minHeight: 120, borderRadius: 20, borderWidth: 1.5, borderStyle: done ? "solid" : "dashed", borderColor: done ? "#14A44D" : palette.navy4, backgroundColor: done ? "#0F2A1E" : palette.navy2, alignItems: "center", justifyContent: "center", gap: 6, padding: 14, opacity: pressed ? 0.85 : 1 }, style]}>
      {busy ? <ActivityIndicator color={palette.volt} /> : <Ionicons name={done ? "checkmark-circle" : icon} size={28} color={done ? "#4ADE80" : palette.volt} />}
      <PText size={15} weight="bold" style={{ textAlign: "center" }}>{title}</PText>
      <PMut size={12} style={{ textAlign: "center" }}>{done ? "Uploaded · tap to replace" : sub}</PMut>
    </Pressable>
  );
}

/** Tips card with check rows. */
export function Tips({ items }: { items: string[] }) {
  return (
    <PCard style={{ padding: 16, gap: 10 }}>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: palette.navy5, alignItems: "center", justifyContent: "center", marginTop: 1 }}><Ionicons name="checkmark" size={14} color={palette.volt} /></View>
          <PText size={14} style={{ flex: 1 }}>{t}</PText>
        </View>
      ))}
    </PCard>
  );
}

export function PChip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 999, justifyContent: "center", borderWidth: 1.5, borderColor: on ? palette.volt : palette.navy4, backgroundColor: on ? palette.volt : "transparent" }}>
      <RNText style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: on ? palette.navy : palette.white }}>{label}</RNText>
    </Pressable>
  );
}

export function PError({ message }: { message: string }) {
  return <View style={{ backgroundColor: "#3A1418", borderRadius: 16, padding: 14 }}><PText size={14} weight="bold" color="#FF8A8F">{message}</PText></View>;
}

/** Volt dashed stripe accent. */
export function Stripe({ width = 64 }: { width?: number }) {
  return <View style={{ flexDirection: "row", gap: 8, width, overflow: "hidden" }}>{Array.from({ length: Math.ceil(width / 22) }, (_, i) => <View key={i} style={{ width: 14, height: 6, borderRadius: 3, backgroundColor: palette.volt }} />)}</View>;
}

/** Dark Pro page: safe area + scroll, content grows so a `footer` sits at the bottom like the design. */
export function PScreen({ children, footer, refreshing, onRefresh, gap = 18 }: { children: ReactNode; footer?: ReactNode; refreshing?: boolean; onRefresh?: () => void; gap?: number }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.navy }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 20, paddingBottom: 28, gap }}
        refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={palette.proMut} /> : undefined}>
        {children}
        {footer && <View style={{ marginTop: "auto", gap: 10, paddingTop: 8 }}>{footer}</View>}
      </ScrollView>
    </SafeAreaView>
  );
}
