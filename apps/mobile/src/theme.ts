/** Design tokens from the BLUFORCE design file. Customer screens are light; Pro screens are dark. */
export const palette = {
  navy: "#0A1128", navy2: "#141D38", navy3: "#232E52", navy4: "#2A3557", navy5: "#1F2A4D", proMut: "#9AA3BA", blue: "#1A2E94", blueSoft: "#E8ECFF", volt: "#D7FF3A", cream: "#F2F3EE",
  white: "#FFFFFF", line: "#E6E8E0", mut: "#586074", mutDark: "#8F98B0",
  ok: "#0E7A39", okBg: "#E3F6EA", warn: "#8A5200", warnBg: "#FFF3D6", bad: "#C2333B", badBg: "#FDECEC",
} as const;

export interface Theme {
  mode: "customer" | "pro"; bg: string; card: string; text: string; mut: string; line: string;
  primary: string; onPrimary: string; accent: string; onAccent: string; input: string;
}
export const customerTheme: Theme = { mode: "customer", bg: palette.cream, card: palette.white, text: palette.navy, mut: palette.mut, line: palette.line, primary: palette.navy, onPrimary: palette.white, accent: palette.volt, onAccent: palette.navy, input: palette.white };
export const proTheme: Theme = { mode: "pro", bg: palette.navy, card: palette.navy2, text: palette.white, mut: palette.mutDark, line: palette.navy3, primary: palette.volt, onPrimary: palette.navy, accent: palette.volt, onAccent: palette.navy, input: palette.navy3 };

export const fonts = { display: "BricolageGrotesque_800ExtraBold", displaySemi: "BricolageGrotesque_600SemiBold", body: "Manrope_500Medium", bodySemi: "Manrope_600SemiBold", bodyBold: "Manrope_700Bold", bodyXBold: "Manrope_800ExtraBold" } as const;
export const radius = { sm: 12, md: 16, lg: 20, xl: 24, pill: 999 } as const;
export const space = (n: number) => n * 4;
