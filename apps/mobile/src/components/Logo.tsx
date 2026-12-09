import Svg, { G, Path, Rect } from "react-native-svg";
import { Text, View } from "react-native";
import { fonts } from "@/theme";

/** BLUFORCE mark from the design file (collar badge on cream tile). */
export function LogoMark({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44" accessibilityLabel="BLUFORCE">
      <Rect width={44} height={44} rx={13} fill="#F6F0E2" />
      <G transform="translate(22 22) scale(.78) translate(-22 -20.5)">
        <Path d="M6 9H21V32Z" fill="#1A2E94" stroke="#1A2E94" strokeWidth={2} strokeLinejoin="round" />
        <Path d="M38 9H23V32Z" fill="#1A2E94" stroke="#1A2E94" strokeWidth={2} strokeLinejoin="round" />
        <Path d="M10 14L19 28M34 14L25 28" fill="none" stroke="#F6F0E2" strokeWidth={2} strokeLinecap="round" strokeDasharray="3 3" />
      </G>
    </Svg>
  );
}

/** Wordmark: BLU + FORCE. */
export function Wordmark({ size = 56, light = true }: { size?: number; light?: boolean }) {
  return (
    <Text style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 0.98, letterSpacing: -size * 0.03, color: light ? "#FFFFFF" : "#0A1128" }}>
      BLU<Text style={{ color: light ? "#5C74FF" : "#1A2E94" }}>FORCE</Text>
    </Text>
  );
}

export function LogoLockup({ light = false }: { light?: boolean }) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><LogoMark size={36} /><Wordmark size={22} light={light} /></View>;
}
