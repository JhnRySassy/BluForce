import React, { forwardRef, type ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text as RNText, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useTheme } from "@/providers/ThemeProvider";
import { fonts, palette, radius, space } from "@/theme";
import { Circle, In, goBack } from "@/design/kit";

// ---------- Typography ----------
type Variant = "display" | "title" | "h2" | "body" | "bodyBold" | "label" | "small";
const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, letterSpacing: -1 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, letterSpacing: -0.8 },
  h2: { fontFamily: fonts.displaySemi, fontSize: 19, lineHeight: 24, letterSpacing: -0.4 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyBold: { fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.bodyXBold, fontSize: 11, letterSpacing: 1.4, textTransform: "uppercase" },
  small: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
};
export function Text({ variant = "body", muted, color, style, ...rest }: TextProps & { variant?: Variant; muted?: boolean; color?: string }) {
  const t = useTheme();
  return <RNText {...rest} style={[VARIANTS[variant], { color: color ?? (muted || variant === "label" ? t.mut : t.text) }, style]} />;
}

// ---------- Layout ----------
export function Screen({ children, scroll = true, refreshing, onRefresh, footer, padded = true, style, bg }: {
  children: ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; footer?: ReactNode; padded?: boolean; style?: StyleProp<ViewStyle>; bg?: string;
}) {
  const t = useTheme();
  const inner = [{ padding: padded ? 20 : 0, gap: 20 }, style];
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={{ flex: 1, backgroundColor: bg ?? t.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={[inner, { paddingBottom: 32, flexGrow: 1 }]} keyboardShouldPersistTaps="handled"
            refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={t.mut} /> : undefined}>{children}</ScrollView>
        ) : <SafeAreaView edges={["bottom"]} style={[{ flex: 1 }, inner]}>{children}</SafeAreaView>}
        {footer && <SafeAreaView edges={["bottom"]} style={{ paddingTop: 14, paddingHorizontal: 20, paddingBottom: 26, borderTopWidth: 1, borderColor: t.mode === "pro" ? palette.navy3 : palette.line, backgroundColor: t.mode === "pro" ? palette.navy : palette.white }}>{footer}</SafeAreaView>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function Row({ children, gap = 3, style, justify }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; justify?: ViewStyle["justifyContent"] }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: space(gap), justifyContent: justify }, style]}>{children}</View>;
}
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const t = useTheme();
  const s = [{ backgroundColor: t.card, borderRadius: 24, padding: 16, borderWidth: 1, borderColor: t.mode === "pro" ? palette.navy3 : palette.line, gap: space(2) }, style];
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.85 }]}>{children}</Pressable> : <View style={s}>{children}</View>;
}
export function Divider() { const t = useTheme(); return <View style={{ height: 1, backgroundColor: t.line }} />; }

// ---------- Controls ----------
type BtnKind = "primary" | "accent" | "outline" | "ghost" | "danger";
export function Button({ title, onPress, kind = "primary", loading, disabled, icon, style }: {
  title: string; onPress?: () => void; kind?: BtnKind; loading?: boolean; disabled?: boolean; icon?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const map: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary }, accent: { bg: t.accent, fg: t.onAccent },
    outline: { bg: t.mode === "pro" ? "transparent" : palette.white, fg: t.text, border: t.mode === "pro" ? palette.navy4 : "#D5D8CC" }, ghost: { bg: "transparent", fg: t.text },
    danger: { bg: "#B3262E", fg: palette.white },
  };
  const c = map[kind];
  const off = disabled || loading;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!loading }} disabled={off} onPress={onPress}
      style={({ pressed }) => [{ minHeight: 56, borderRadius: radius.pill, paddingHorizontal: space(5), alignItems: "center", justifyContent: "center", flexDirection: "row", gap: space(2), backgroundColor: c.bg, borderWidth: c.border ? 1.5 : 0, borderColor: c.border, opacity: loading ? 0.85 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, disabled && (kind === "primary" || kind === "accent") && { backgroundColor: t.mode === "pro" ? palette.navy4 : palette.line }, style]}>
      {loading ? <ActivityIndicator color={c.fg} /> : <>{icon}<RNText style={{ fontFamily: fonts.bodyXBold, fontSize: 16, color: disabled && (kind === "primary" || kind === "accent") ? (t.mode === "pro" ? palette.proMut : "#8A90A0") : c.fg }}>{title}</RNText></>}
    </Pressable>
  );
}

/** `.in` — 56px, r14, 1.5px border with the Force Blue focus ring (delegates to the design kit). */
export const Input = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps & { label?: string; error?: string | null; hint?: string }>(function Input({ label, error, hint, style, ...rest }, ref) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {label && <RNText style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: t.mut }}>{label}</RNText>}
      <In ref={ref} invalid={!!error} {...rest} style={style} />
      {error ? <Text variant="small" color={palette.bad}>{error}</Text> : hint ? <Text variant="small" muted>{hint}</Text> : null}
    </View>
  );
});

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: space(4), borderRadius: radius.pill, justifyContent: "center", borderWidth: 1.5, borderColor: selected ? t.primary : t.line, backgroundColor: selected ? t.primary : t.card }}>
      <RNText style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: selected ? t.onPrimary : t.text }}>{label}</RNText>
    </Pressable>
  );
}

export type Tone = "ok" | "warn" | "bad" | "info" | "mute";
const TONES: Record<Tone, [string, string]> = { ok: [palette.okBg, palette.ok], warn: [palette.warnBg, palette.warn], bad: [palette.badBg, palette.bad], info: [palette.blueSoft, palette.blue], mute: ["#EEF0E8", "#3D4559"] };
export function Pill({ label, tone = "mute" }: { label: string; tone?: Tone }) {
  const [bg, fg] = TONES[tone];
  return <View style={{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: 3 }}><RNText style={{ color: fg, fontFamily: fonts.bodyXBold, fontSize: 11 }}>{label}</RNText></View>;
}

export function KV({ k, v, strong }: { k: string; v: ReactNode; strong?: boolean }) {
  return <Row justify="space-between"><Text muted={!strong} variant={strong ? "bodyBold" : "body"}>{k}</Text>{typeof v === "string" ? <Text variant="bodyBold">{v}</Text> : v}</Row>;
}

export function ListItem({ title, subtitle, right, onPress }: { title: string; subtitle?: string; right?: ReactNode; onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? "button" : undefined} onPress={onPress} style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", minHeight: 56, paddingVertical: space(2), gap: space(3) }, pressed && onPress && { opacity: 0.7 }]}>
      <View style={{ flex: 1 }}><Text variant="bodyBold">{title}</Text>{subtitle && <Text variant="small" muted>{subtitle}</Text>}</View>
      {right ?? (onPress && <RNText style={{ color: t.mut, fontSize: 20 }}>›</RNText>)}
    </Pressable>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return <View style={{ alignItems: "center", paddingVertical: space(10), gap: space(2) }}><Text variant="h2" style={{ textAlign: "center" }}>{title}</Text>{body && <Text muted style={{ textAlign: "center" }}>{body}</Text>}{action}</View>;
}
export function Loading() { const t = useTheme(); return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: space(10), backgroundColor: t.bg }}><ActivityIndicator color={t.mut} /></View>; }
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <View style={{ backgroundColor: palette.badBg, borderRadius: radius.md, padding: space(3.5), gap: space(2) }}><RNText style={{ color: palette.bad, fontFamily: fonts.bodyBold }}>{message}</RNText>{onRetry && <Pressable onPress={onRetry}><RNText style={{ color: palette.bad, fontFamily: fonts.bodyXBold, textDecorationLine: "underline" }}>Try again</RNText></Pressable>}</View>;
}
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: Tone }) {
  const [bg, fg] = TONES[tone];
  return <View style={{ backgroundColor: bg, borderRadius: radius.md, padding: space(3.5) }}><RNText style={{ color: fg, fontFamily: fonts.bodySemi, fontSize: 14, lineHeight: 20 }}>{children}</RNText></View>;
}

/** 6-digit code field with a single hidden input (works with SMS autofill). */
export function CodeInput({ value, onChange, length = 6 }: { value: string; onChange: (v: string) => void; length?: number }) {
  const t = useTheme();
  return (
    <View>
      <Row gap={2} style={{ justifyContent: "center" }}>
        {Array.from({ length }, (_, i) => (
          <View key={i} style={{ width: 48, height: 60, borderRadius: 14, borderWidth: 1.5, borderColor: i === value.length ? (t.mode === "pro" ? palette.volt : palette.blue) : t.mode === "pro" ? palette.navy4 : "#D5D8CC", backgroundColor: t.input, alignItems: "center", justifyContent: "center" }}>
            <RNText style={{ fontFamily: fonts.display, fontSize: 24, color: t.text }}>{value[i] ?? ""}</RNText>
          </View>
        ))}
      </Row>
      <TextInput value={value} onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, length))} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" autoFocus maxLength={length}
        accessibilityLabel="Verification code" style={[StyleSheet.absoluteFill, { opacity: 0.02, color: "transparent" }]} />
    </View>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <View style={{ gap: space(2.5) }}><Row justify="space-between"><Text variant="h2">{title}</Text>{action}</Row>{children}</View>;
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  const t = useTheme();
  // onBack is usually router.back; with no history (deep link / refresh) fall back to the section start.
  const back = onBack && (() => (onBack === router.back ? goBack(t.mode === "pro" ? "/pro" : "/") : onBack()));
  return (
    <Row justify="space-between" style={{ minHeight: 44 }}>
      {back ? <Circle onPress={back} /> : <View style={{ width: 44 }} />}
      {title ? <Text variant="bodyBold" numberOfLines={1} style={{ flex: 1, textAlign: "center" }}>{title}</Text> : <View style={{ flex: 1 }} />}
      <View style={{ minWidth: 44, alignItems: "flex-end" }}>{right}</View>
    </Row>
  );
}
