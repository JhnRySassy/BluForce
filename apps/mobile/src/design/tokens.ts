/**
 * Design tokens copied 1:1 from the BLUFORCE design file (Foundations + every artboard's CSS).
 * Never introduce a color here that the design file doesn't use.
 */
export const C = {
  // brand
  night: "#0A1128", blue: "#1A2E94", blueDeep: "#14258A", volt: "#D7FF3A", chalk: "#F2F3EE", cream: "#F6F0E2", slate: "#586074",
  white: "#FFFFFF", line: "#E6E8E0", line2: "#D5D8CC", line3: "#DADDD2", dash: "#B9BEAF", focus: "#E0E5FF",
  // status
  go: "#14A44D", ok: "#0E7A39", okBg: "#E3F6EA", caution: "#FFB020", warn: "#8A5200", warnBg: "#FFF3D6", amber: "#B26A00",
  stop: "#D7373F", bad: "#C2333B", badBg: "#FDECEC", red: "#B3262E", info: "#14258A", infoBg: "#E8ECFF", infoBg2: "#DCE2FF",
  mute: "#3D4559", muteBg: "#EEF0E8", faint: "#8A90A0", sub: "#C5CBDA", star: "#FFB020", starOff: "#E1E3DA", toggleOff: "#B9BDAF",
  // pro (dark)
  p1: "#141D38", p2: "#232E52", p3: "#2A3557", pNav: "#1A2444", pm: "#9AA3BA", plbl: "#8F98B0", pFaint: "#A9B1C7", pGreen: "#4ADE80", pTrack: "#1E2945",
} as const;

/** Category tiles (B1, C, B2) — same colors and icons as the design. */
export const GROUPS = {
  aircon: { name: "Aircon", tab: "Aircon", bg: "#E8ECFF", c: "#1A2E94", icon: "aircon" },
  electrical: { name: "Electrical", tab: "Electrical", bg: "#FFF3D6", c: "#B26A00", icon: "bolt" },
  plumbing: { name: "Plumbing", tab: "Plumbing", bg: "#E2F4FB", c: "#0B7FAB", icon: "drop" },
  appliance: { name: "Appliance", tab: "Appliance", bg: "#F1E8FF", c: "#7A3FD1", icon: "washer" },
  auto: { name: "Auto", tab: "Auto", bg: "#FDECEC", c: "#C2333B", icon: "car" },
  cleaning: { name: "Cleaning", tab: "Cleaning", bg: "#E3F6EA", c: "#0E7A39", icon: "sofa" },
  carpentry: { name: "Carpentry", tab: "Carpentry & paint", bg: "#F5EDE3", c: "#8A5A2B", icon: "hammer" },
} as const;
export type GroupKey = keyof typeof GROUPS;
export const GROUP_ORDER: GroupKey[] = ["aircon", "electrical", "plumbing", "appliance", "auto", "cleaning", "carpentry"];

/** Avatar tile backgrounds used for people (MA, RS, LF…) in the design. */
export const AVATAR_BG = ["#E8ECFF", "#FFF3D6", "#E3F6EA", "#F1E8FF", "#FDECEC", "#E2F4FB"] as const;

export const F = {
  r400: "Manrope_400Regular", r500: "Manrope_500Medium", r600: "Manrope_600SemiBold", r700: "Manrope_700Bold", r800: "Manrope_800ExtraBold",
  d600: "BricolageGrotesque_600SemiBold", d700: "BricolageGrotesque_700Bold", d800: "BricolageGrotesque_800ExtraBold",
} as const;

/** Layout from the Dev handoff specs: 20 side margin, 112 bottom padding above the nav island. */
export const L = { side: 20, navPad: 112, gap: 20 } as const;
