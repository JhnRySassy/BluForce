import React, { forwardRef, useEffect, useRef, type ReactNode } from "react";
import {
  ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, Text as RNText, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { useTheme } from "@/providers/ThemeProvider";
import { AVATAR_BG, C, F } from "./tokens";
import { Icon, type IconName } from "./Icon";

/** Customer screens are light (Chalk); Pro screens are dark (Night). Every kit piece follows the active theme. */
export function useDark() { return useTheme().mode === "pro"; }

// ---------------------------------------------------------------- text
type W = 400 | 500 | 600 | 700 | 800;
const BODY: Record<W, string> = { 400: F.r400, 500: F.r500, 600: F.r600, 700: F.r700, 800: F.r800 };
const DISPLAY: Record<W, string> = { 400: F.d600, 500: F.d600, 600: F.d600, 700: F.d700, 800: F.d800 };

export interface TProps {
  children?: ReactNode; s?: number; w?: W; d?: boolean; c?: string; lh?: number; ls?: number; up?: boolean; center?: boolean;
  lines?: number; style?: StyleProp<TextStyle>; mut?: boolean; flex?: boolean; onPress?: () => void; a11y?: string;
}
/**
 * Text that mirrors the design's CSS: `d` = Bricolage Grotesque (class "d", −3% tracking), otherwise Manrope.
 * `lh` is a multiplier when < 4, else px. `ls` is letter-spacing in em, like the CSS.
 */
export function T({ children, s = 16, w, d, c, lh, ls, up, center, lines, style, mut, flex, onPress, a11y }: TProps) {
  const dark = useDark();
  const weight = w ?? (d ? 800 : 400);
  const color = c ?? (mut ? (dark ? C.pm : C.slate) : dark ? C.white : C.night);
  const st: TextStyle = {
    fontFamily: d ? DISPLAY[weight] : BODY[weight], fontSize: s, color,
    letterSpacing: (ls ?? (d ? -0.03 : 0)) * s,
    ...(lh !== undefined ? { lineHeight: lh < 4 ? lh * s : lh } : {}),
    ...(up ? { textTransform: "uppercase" } : {}), ...(center ? { textAlign: "center" } : {}), ...(flex ? { flex: 1 } : {}),
  };
  return <RNText numberOfLines={lines} onPress={onPress} accessibilityLabel={a11y} style={[st, style]}>{children}</RNText>;
}
/** `.lbl` — 800 11px, +12% tracking, uppercase, slate (pro: #8F98B0). */
export function Lbl({ children, c, style }: { children: ReactNode; c?: string; style?: StyleProp<TextStyle> }) {
  const dark = useDark();
  return <T s={11} w={800} ls={0.12} up c={c ?? (dark ? C.plbl : C.slate)} style={style}>{children}</T>;
}
/** Display heading (class "d", weight 800). */
export function H({ children, s = 32, lh = 1.05, c, style, center }: { children: ReactNode; s?: number; lh?: number; c?: string; style?: StyleProp<TextStyle>; center?: boolean }) {
  return <T d s={s} lh={lh} c={c} style={style} center={center}>{children}</T>;
}

// ---------------------------------------------------------------- layout
export function Row({ children, gap = 12, style, between = true, align = "center" }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; between?: boolean; align?: ViewStyle["alignItems"] }) {
  return <View style={[{ flexDirection: "row", alignItems: align, justifyContent: between ? "space-between" : "flex-start", gap }, style]}>{children}</View>;
}
export function Col({ children, gap = 0, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "column", gap }, style]}>{children}</View>;
}

/**
 * A full artboard: safe area, scroll, the design's padding (20 20 32, or 20 20 112 above the nav island)
 * and 20px gap. `footer` is the white sticky bar used by D, E, G-steps; `overlay` renders above the scroll (sheets).
 */
export function Screen({
  children, bg, pad = [20, 20, 32], gap = 20, footer, refreshing, onRefresh, scroll = true, nav = false, style, edges = ["top", "left", "right"], keyboard = true, overlay, grow = true,
}: {
  children: ReactNode; bg?: string; pad?: [number, number, number] | number; gap?: number; footer?: ReactNode; refreshing?: boolean; onRefresh?: () => void;
  scroll?: boolean; nav?: boolean; style?: StyleProp<ViewStyle>; edges?: ("top" | "left" | "right" | "bottom")[]; keyboard?: boolean; overlay?: ReactNode; grow?: boolean;
}) {
  const dark = useDark();
  const back = bg ?? (dark ? C.night : C.chalk);
  const p = typeof pad === "number" ? [pad, pad, pad] : pad;
  const inner: StyleProp<ViewStyle> = [{ paddingTop: p[0], paddingHorizontal: p[1], paddingBottom: nav ? 112 : p[2], gap }, grow && { flexGrow: 1 }, style];
  const body = scroll ? (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={inner} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={dark ? C.pm : C.slate} /> : undefined}>
      {children}
    </ScrollView>
  ) : <View style={[{ flex: 1 }, inner]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: back }}>
      {keyboard ? <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>{body}{footer}</KeyboardAvoidingView> : <>{body}{footer}</>}
      {overlay}
    </SafeAreaView>
  );
}

/** Sticky bottom bar (design: white, top border, padding 14 20 26). Pro: Night with #232E52 border. */
export function Footer({ children, style, gap = 14, plain }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number; plain?: boolean }) {
  const dark = useDark();
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ paddingTop: 14, paddingHorizontal: 20, paddingBottom: Math.max(26, insets.bottom + 10), gap, backgroundColor: plain ? "transparent" : dark ? C.night : C.white, borderTopWidth: plain ? 0 : 1, borderTopColor: dark ? C.p2 : C.line }, style]}>
      {children}
    </View>
  );
}

/** `.card` (white, r24, #E6E8E0 border) or `.pc` on Pro (#141D38, #232E52 border). */
export function Card({ children, style, onPress, a11y, flat }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; a11y?: string; flat?: boolean }) {
  const dark = useDark();
  const base: ViewStyle = { backgroundColor: dark ? C.p1 : C.white, borderRadius: 24, borderWidth: flat ? 0 : 1, borderColor: dark ? C.p2 : C.line };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} style={({ pressed }) => [base, style, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}>{children}</Pressable>;
}

/** Any pressable block that should look exactly like its design `<a>` (no extra styling). */
export function Tap({ children, onPress, href, style, a11y, disabled, role = "button" }: { children: ReactNode; onPress?: () => void; href?: Href; style?: StyleProp<ViewStyle>; a11y?: string; disabled?: boolean; role?: "button" | "link" | "switch" | "radio" | "checkbox" | "tab" }) {
  const go = onPress ?? (href ? () => router.push(href) : undefined);
  return <Pressable accessibilityRole={role} accessibilityLabel={a11y} disabled={disabled || !go} onPress={go} style={({ pressed }) => [style, pressed && go && { opacity: 0.88 }]}>{children}</Pressable>;
}

// ---------------------------------------------------------------- controls
export type BtnKind = "dark" | "line" | "volt" | "red" | "pline" | "ghost" | "white";
/** `.btn` — 56px pill, 800 16px. Kinds: b-dark, b-line, b-volt, b-red; on Pro `pline` is the outlined variant (.pl). */
export function Btn({ title, kind = "dark", onPress, href, icon, iconRight, loading, disabled, style, small, a11y, textColor }: {
  title: string; kind?: BtnKind; onPress?: () => void; href?: Href; icon?: IconName | ReactNode; iconRight?: IconName | ReactNode; loading?: boolean; disabled?: boolean;
  style?: StyleProp<ViewStyle>; small?: boolean; a11y?: string; textColor?: string;
}) {
  const dark = useDark();
  const kinds: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
    dark: { bg: C.night, fg: C.white }, line: { bg: C.white, fg: C.night, border: C.line2 }, volt: { bg: C.volt, fg: C.night },
    red: { bg: C.red, fg: C.white }, pline: { bg: "transparent", fg: C.white, border: C.p3 }, ghost: { bg: "transparent", fg: dark ? C.pm : C.slate }, white: { bg: C.white, fg: C.night },
  };
  const off = disabled || loading;
  // Disabled look from the design: grey pill (#E6E8E0 / #8A90A0) on light, #2A3557 / #9AA3BA on Pro.
  const k = disabled && (kind === "dark" || kind === "volt") ? (dark ? { bg: C.p3, fg: C.pm } : { bg: C.line, fg: C.faint }) : kinds[kind];
  const fg = textColor ?? k.fg;
  const go = onPress ?? (href ? () => router.push(href) : undefined);
  const ic = (x: IconName | ReactNode | undefined) => (typeof x === "string" ? <Icon name={x as IconName} size={20} color={fg} /> : x);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? title} accessibilityState={{ disabled: !!off, busy: !!loading }} disabled={off} onPress={go}
      style={({ pressed }) => [{
        minHeight: small ? 40 : 56, paddingHorizontal: small ? 16 : 22, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
        backgroundColor: k.bg, borderWidth: "border" in k && k.border ? 1.5 : 0, borderColor: "border" in k ? k.border : undefined, opacity: loading ? 0.85 : disabled && kind !== "dark" && kind !== "volt" ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }],
      }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <>
        {ic(icon)}
        <T s={small ? 13 : 16} w={800} c={fg}>{title}</T>
        {ic(iconRight)}
      </>}
    </Pressable>
  );
}

/** `.back` — 44px circle. Used for back buttons and round icon buttons in headers. */
export function Circle({ icon = "back", onPress, a11y = "Back", size = 44, bg, fg, border, children, iconSize = 22, d }: {
  icon?: IconName; onPress?: () => void; a11y?: string; size?: number; bg?: string; fg?: string; border?: string; children?: ReactNode; iconSize?: number; d?: string;
}) {
  const dark = useDark();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} hitSlop={6} onPress={onPress}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: 999, backgroundColor: bg ?? (dark ? C.p1 : C.white), borderWidth: 1, borderColor: border ?? (dark ? C.p2 : C.line), alignItems: "center", justifyContent: "center", opacity: pressed ? 0.8 : 1 })}>
      {children ?? <Icon name={d ? undefined : icon} d={d} size={iconSize} color={fg ?? (dark ? C.white : C.night)} />}
    </Pressable>
  );
}

/** Goes back, or to `fallback` when there's no history (deep link, refresh). */
export function goBack(fallback: Href = "/") { if (router.canGoBack()) router.back(); else router.replace(fallback); }
export function Back({ fallback, onPress }: { fallback?: Href; onPress?: () => void }) {
  return <Circle onPress={onPress ?? (() => goBack(fallback))} />;
}

/** `.top` — back button + optional title/subtitle + right slot (min-height 48, gap 12). */
export function Top({ title, sub, right, fallback, onBack, titleSize = 22, children, noBack }: {
  title?: string; sub?: string; right?: ReactNode; fallback?: Href; onBack?: () => void; titleSize?: number; children?: ReactNode; noBack?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
      {!noBack && <Back fallback={fallback} onPress={onBack} />}
      {children ?? <View style={{ flex: 1 }}>
        {title ? <T d s={titleSize} lh={1.1}>{title}</T> : null}
        {sub ? <T s={13} mut>{sub}</T> : null}
      </View>}
      {right}
    </View>
  );
}

/** Step header used by G1–G4: back · 4 progress bars · "n / 4". */
export function Steps({ step, of = 4, fallback, onBack }: { step: number; of?: number; fallback?: Href; onBack?: () => void }) {
  return (
    <Top fallback={fallback} onBack={onBack} right={<Lbl>{`${step} / ${of}`}</Lbl>}>
      <View style={{ flex: 1, flexDirection: "row", gap: 6 }}>
        {Array.from({ length: of }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: i < step ? C.night : C.line3 }} />)}
      </View>
    </Top>
  );
}

/** `.chip` / `.chip.on`. `tall` = the 44px chip variant. */
export function Chip({ label, on, onPress, tall, icon, style, a11y }: { label: string; on?: boolean; onPress?: () => void; tall?: boolean; icon?: ReactNode; style?: StyleProp<ViewStyle>; a11y?: string }) {
  const dark = useDark();
  const bg = on ? (dark ? C.volt : C.night) : dark ? C.p1 : C.white;
  const bd = on ? (dark ? C.volt : C.night) : dark ? C.p3 : C.line2;
  const fg = on ? (dark ? C.night : C.white) : dark ? C.white : C.night;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: !!on }} onPress={onPress}
      style={({ pressed }) => [{ minHeight: tall ? 44 : 40, paddingHorizontal: tall ? 16 : 14, borderRadius: 999, borderWidth: 1.5, borderColor: bd, backgroundColor: bg, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", opacity: pressed ? 0.85 : 1 }, style]}>
      {icon}
      <T s={13} w={700} c={fg}>{label}</T>
    </Pressable>
  );
}
export function Chips({ children, gap = 8, style, scroll }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; scroll?: boolean }) {
  if (scroll) return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={[{ gap, paddingRight: 20 }, style]}>{children}</ScrollView>;
  return <View style={[{ flexDirection: "row", flexWrap: "wrap", gap }, style]}>{children}</View>;
}

/** `.in` — 56px, r14, 1.5px border, 600 15px. Focus ring #1A2E94 + 4px #E0E5FF like the design. */
export const In = forwardRef<React.ComponentRef<typeof TextInput>, TextInputProps & { invalid?: boolean; box?: StyleProp<ViewStyle>; left?: ReactNode; right?: ReactNode }>(function In({ invalid, style, box, left, right, multiline, onFocus, onBlur, ...rest }, ref) {
  const dark = useDark();
  const focus = useRef(new Animated.Value(0)).current;
  const border = focus.interpolate({ inputRange: [0, 1], outputRange: [invalid ? C.stop : dark ? C.p3 : C.line2, invalid ? C.stop : C.blue] });
  return (
    <Animated.View style={[{ minHeight: multiline ? 120 : 56, borderRadius: 14, borderWidth: 1.5, borderColor: border, backgroundColor: dark ? C.p1 : C.white, flexDirection: "row", alignItems: multiline ? "flex-start" : "center", paddingHorizontal: 16, gap: 10 }, box]}>
      {left}
      <TextInput ref={ref} placeholderTextColor={dark ? C.pm : "#8A90A0"} multiline={multiline}
        onFocus={(e) => { Animated.timing(focus, { toValue: 1, duration: 120, useNativeDriver: false }).start(); onFocus?.(e); }}
        onBlur={(e) => { Animated.timing(focus, { toValue: 0, duration: 120, useNativeDriver: false }).start(); onBlur?.(e); }}
        style={[{ flex: 1, minHeight: multiline ? 120 : 52, fontFamily: F.r600, fontSize: 15, color: dark ? C.white : C.night, paddingVertical: multiline ? 14 : 0, lineHeight: multiline ? 22 : undefined, textAlignVertical: multiline ? "top" : "center" }, style]}
        {...rest} />
      {right}
    </Animated.View>
  );
});

/** `.fl` — label (700 13px slate / #9AA3BA) above a field, 6px gap. */
export function Field({ label, children, hint, error, right }: { label: string; children: ReactNode; hint?: string; error?: string | null; right?: ReactNode }) {
  const dark = useDark();
  return (
    <View style={{ gap: 6 }}>
      <Row><T s={13} w={700} c={dark ? C.pm : C.slate}>{label}</T>{right}</Row>
      {children}
      {error ? <T s={12} w={700} c={C.stop}>{error}</T> : hint ? <T s={12} mut>{hint}</T> : null}
    </View>
  );
}

/** Initials tile (MA, RS…) — size, radius and background as drawn. */
export function Avatar({ name, size = 56, radius = 18, bg, fg, fs, uri }: { name?: string | null; size?: number; radius?: number; bg?: string; fg?: string; fs?: number; uri?: string | null }) {
  const initials = initialsOf(name);
  const tile = bg ?? AVATAR_BG[hash(name ?? "") % AVATAR_BG.length];
  if (uri) {
    return <Image source={{ uri }} accessibilityLabel={name ?? "Photo"} style={{ width: size, height: size, borderRadius: radius, backgroundColor: tile }} />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: tile, alignItems: "center", justifyContent: "center" }}>
      <T s={fs ?? Math.round(size * 0.29)} w={800} c={fg ?? C.night}>{initials}</T>
    </View>
  );
}
export function initialsOf(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "B") + (parts[1]?.[0] ?? "")).toUpperCase();
}
export function avatarBg(name?: string | null) { return AVATAR_BG[hash(name ?? "") % AVATAR_BG.length]; }
function hash(s: string) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

/** Status pill (11px 800, r999, 4×10 padding) — ok / warn / bad / info / mute like the design. */
export type Tone = "ok" | "warn" | "bad" | "info" | "mute" | "volt";
const TONE: Record<Tone, [string, string]> = { ok: [C.okBg, C.ok], warn: [C.warnBg, C.warn], bad: [C.badBg, C.bad], info: [C.infoBg, C.info], mute: [C.muteBg, C.mute], volt: [C.volt, C.night] };
export function Pill({ label, tone = "mute", style, colors }: { label: string; tone?: Tone; style?: StyleProp<ViewStyle>; colors?: [string, string] }) {
  const [bg, fg] = colors ?? TONE[tone];
  return <View style={[{ alignSelf: "flex-start", backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }, style]}><T s={11} w={800} ls={0.04} c={fg}>{label}</T></View>;
}

/** Toggle switch drawn like the design (52×30 track, 26 knob). */
export function Toggle({ on, onPress, a11y, track = [C.blue, C.toggleOff] }: { on: boolean; onPress?: () => void; a11y: string; track?: [string, string] }) {
  const x = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(x, { toValue: on ? 1 : 0, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(); }, [on, x]);
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={a11y} accessibilityState={{ checked: on }} onPress={onPress} hitSlop={8}>
      <View style={{ width: 52, height: 30, borderRadius: 999, backgroundColor: on ? track[0] : track[1], justifyContent: "center" }}>
        <Animated.View style={{ position: "absolute", top: 2, left: x.interpolate({ inputRange: [0, 1], outputRange: [2, 24] }), width: 26, height: 26, borderRadius: 999, backgroundColor: C.white }} />
      </View>
    </Pressable>
  );
}

/** Radio ring used by I9 / I13 / A4b (22px ring, volt dot when on). */
export function Radio({ on, ring, dot }: { on: boolean; ring?: string; dot?: string }) {
  return (
    <View style={{ width: 22, height: 22, borderRadius: 999, borderWidth: 2, borderColor: ring ?? (on ? C.volt : "#D5D8CC"), alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: dot ?? (on ? C.volt : "transparent") }} />
    </View>
  );
}

/** Square checkbox (22px, r7). */
export function Check({ on, dark }: { on: boolean; dark?: boolean }) {
  return (
    <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: on ? (dark ? C.volt : C.night) : dark ? C.p3 : C.line2, backgroundColor: on ? (dark ? C.volt : C.night) : "transparent", alignItems: "center", justifyContent: "center" }}>
      {on && <Icon name="check" size={14} color={dark ? C.night : C.volt} width={3} />}
    </View>
  );
}

/** Thin progress track. */
export function Bar({ pct, track = C.p2, fill = C.volt, h = 6 }: { pct: number; track?: string; fill?: string; h?: number }) {
  return <View style={{ height: h, borderRadius: 999, backgroundColor: track, overflow: "hidden" }}><View style={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: "100%", backgroundColor: fill }} /></View>;
}

/** `.stripe` — volt dashes (14 on, 8 off). */
export function Stripe({ width = 120, h = 8, style }: { width?: number | `${number}%`; h?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width, height: h, flexDirection: "row", gap: 8, overflow: "hidden" }, style]}>
      {Array.from({ length: 40 }, (_, i) => <View key={i} style={{ width: 14, height: h, backgroundColor: C.volt }} />)}
    </View>
  );
}

/** Info / tip box (r18, 14 padding, 13px 1.5 line height) — blue, green, amber or red. */
export function Note({ children, tone = "info", icon, style }: { children: ReactNode; tone?: "info" | "ok" | "warn" | "bad" | "dark"; icon?: IconName; style?: StyleProp<ViewStyle> }) {
  const map = { info: [C.infoBg, C.info], ok: [C.okBg, C.ok], warn: [C.warnBg, C.warn], bad: [C.badBg, C.bad], dark: [C.p1, C.pm] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[{ flexDirection: "row", gap: 10, padding: 14, borderRadius: 18, backgroundColor: bg }, style]}>
      {icon && <Icon name={icon} size={20} color={fg} />}
      {typeof children === "string" ? <T s={13} lh={1.5} c={fg} flex>{children}</T> : <View style={{ flex: 1 }}>{children}</View>}
    </View>
  );
}

/** Divided list row (`.ln` on Pro, 60px rows with a hairline). */
export function ListRow({ icon, title, sub, right, onPress, last, d, danger }: { icon?: IconName; d?: string; title: string; sub?: string; right?: ReactNode; onPress?: () => void; last?: boolean; danger?: boolean }) {
  const dark = useDark();
  const fg = danger ? C.stop : dark ? C.white : C.night;
  return (
    <Tap onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderBottomWidth: last ? 0 : 1, borderBottomColor: dark ? C.p2 : C.muteBg }}>
      {(icon || d) && <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: danger ? C.badBg : dark ? C.p2 : C.chalk, alignItems: "center", justifyContent: "center" }}><Icon name={icon} d={d} size={20} color={danger ? C.stop : dark ? C.volt : C.night} /></View>}
      <View style={{ flex: 1 }}>
        <T s={15} w={700} c={fg}>{title}</T>
        {sub ? <T s={12} mut>{sub}</T> : null}
      </View>
      {right ?? (onPress ? <Icon name="next" size={18} color={dark ? C.pm : C.slate} /> : null)}
    </Tap>
  );
}

/** Key/value line (`.kv`). */
export function KV({ k, v, strong, c, last, vc }: { k: string; v: ReactNode; strong?: boolean; c?: string; last?: boolean; vc?: string }) {
  const dark = useDark();
  return (
    <Row style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: dark ? C.p2 : C.muteBg }}>
      <T s={14} w={strong ? 800 : 500} c={c ?? (strong ? undefined : dark ? C.pm : C.slate)}>{k}</T>
      {typeof v === "string" ? <T s={14} w={strong ? 800 : 700} c={vc}>{v}</T> : v}
    </Row>
  );
}

/** Bottom sheet over a dimmed screen (H6, I4b, P7l, P4e). */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const dark = useDark();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(10,17,40,.55)" }} />
      <View style={{ backgroundColor: dark ? C.p1 : C.white, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: Math.max(28, insets.bottom + 12), gap: 16 }}>
        <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: 999, backgroundColor: dark ? C.p3 : C.line2, marginTop: -8 }} />
        {children}
      </View>
    </Modal>
  );
}

/** Square tinted icon tile (40–52px). */
export function IconTile({ icon, d, size = 44, radius, bg, fg, iconSize }: { icon?: IconName; d?: string; size?: number; radius?: number; bg: string; fg: string; iconSize?: number }) {
  return <View style={{ width: size, height: size, borderRadius: radius ?? size * 0.32, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}><Icon name={icon} d={d} size={iconSize ?? Math.round(size * 0.5)} color={fg} /></View>;
}

/** Loading / empty / error states from BF-States (skeleton, plain reason + one action, retry). */
export function Skeleton({ h = 80, r = 24, style }: { h?: number; r?: number; style?: StyleProp<ViewStyle> }) {
  const dark = useDark();
  const a = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(a, { toValue: 0.6, duration: 700, useNativeDriver: true })]));
    loop.start(); return () => loop.stop();
  }, [a]);
  return <Animated.View style={[{ height: h, borderRadius: r, backgroundColor: dark ? C.p1 : "#E8EAE2", opacity: a }, style]} />;
}
export function Loading({ rows = 4 }: { rows?: number }) {
  return <Screen>{Array.from({ length: rows }, (_, i) => <Skeleton key={i} h={i === 0 ? 48 : 96} />)}</Screen>;
}
export function Empty({ title, body, action, icon = "calendar" }: { title: string; body?: string; action?: ReactNode; icon?: IconName }) {
  const dark = useDark();
  return (
    <View style={{ alignItems: "center", paddingVertical: 36, gap: 10 }}>
      <IconTile icon={icon} size={72} radius={24} bg={dark ? C.p1 : C.white} fg={dark ? C.volt : C.blue} iconSize={32} />
      <T d s={22} center>{title}</T>
      {body ? <T s={14} lh={1.5} mut center style={{ maxWidth: 280 }}>{body}</T> : null}
      {action}
    </View>
  );
}
export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 18, backgroundColor: C.badBg }}>
      <Icon name="alert" size={20} color={C.bad} />
      <T s={13} w={700} lh={1.4} c={C.bad} flex>{message}</T>
      {onRetry && <T s={13} w={800} c={C.bad} onPress={onRetry}>Retry</T>}
    </View>
  );
}

/** Dot separator line used under titles. */
export const Dot = () => <RNText> · </RNText>;

/** Filled stars (#E9A100) as drawn on I21 / P7f; empty ones in #E1E3DA. */
export function Stars({ n, size = 16, gap = 2 }: { n: number; size?: number; gap?: number }) {
  return (
    <View style={{ flexDirection: "row", gap }} accessibilityLabel={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" size={size} color={i <= Math.round(n) ? "#E9A100" : C.starOff} fill={i <= Math.round(n) ? "#E9A100" : C.starOff} width={0} />)}
    </View>
  );
}
