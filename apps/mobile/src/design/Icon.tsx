import { Platform } from "react-native";
import Svg, { Path } from "react-native-svg";

/** Decorative icons are hidden from screen readers. Web uses aria-hidden; the native-only props make React warn on the DOM. */
const HIDDEN = Platform.OS === "web"
  ? ({ "aria-hidden": true } as const)
  : ({ accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const);

/**
 * Icons from the design file: 24px grid, 2px stroke, round caps and joins.
 * `name` picks a path from the set below; `d` draws any other path from the design verbatim.
 */
export const ICONS = {
  back: "M15 18l-6-6 6-6",
  next: "M9 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  check: "M5 12l5 5 9-10",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  arrow: "M5 12h14M13 6l6 6-6 6",
  search: "M11 4a7 7 0 110 14 7 7 0 010-14zM20 20l-4-4",
  mic: "M12 3a3 3 0 013 3v6a3 3 0 01-6 0V6a3 3 0 013-3zM5 11a7 7 0 0014 0M12 18v3",
  bell: "M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 004 0",
  home: "M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z",
  calendar: "M4 6h16v14H4zM4 10h16M9 3v4M15 3v4",
  inbox: "M4 5h16v11H9l-5 4z",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
  shield: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM9 12l2 2 4-4",
  shieldPlain: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z",
  pin: "M12 21s-7-6.2-7-12a7 7 0 1114 0c0 5.8-7 12-7 12z",
  pinDot: "M12 21s-7-6.2-7-12a7 7 0 1114 0c0 5.8-7 12-7 12zM12 11a2 2 0 100-4 2 2 0 000 4z",
  wallet: "M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H3zM3 7V5a2 2 0 012-2h11v4M16 13.5h.01",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  clock: "M12 3a9 9 0 110 18 9 9 0 010-18zM12 7v5l3 2",
  help: "M12 3a9 9 0 110 18 9 9 0 010-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.5 1.2-1.5 2.5M12 17h.01",
  info: "M12 3a9 9 0 110 18 9 9 0 010-18zM12 11v5M12 8h.01",
  doc: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
  camera: "M4 7h3l2-3h6l2 3h3v13H4zM12 10a3.5 3.5 0 110 7 3.5 3.5 0 010-7z",
  camera2: "M4 8h4l2-3h4l2 3h4v12H4zM12 17a3 3 0 100-6 3 3 0 000 6",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2",
  chat: "M4 5h16v11H9l-5 4z",
  send: "M3 11l18-8-8 18-2-8z",
  heart: "M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z",
  gift: "M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9S10 4 7.5 5.5 9 9 12 9zM12 9s2-5 4.5-3.5S15 9 12 9z",
  cash: "M3 7h18v10H3zM12 9v6M9.5 10.5c.5-.8 1.5-1 2.5-1s2 .2 2.5 1",
  card: "M3 6h18v12H3zM3 10h18",
  bill: "M3 6h18v12H3zM12 9a3 3 0 110 6 3 3 0 010-6z",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 018 0v3",
  globe: "M12 3a9 9 0 110 18 9 9 0 010-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  share: "M12 3v12M7 8l5-5 5 5M5 21h14",
  copy: "M9 9h11v11H9zM5 15V4h11",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  filter: "M4 6h16M7 12h10M10 18h4",
  nav: "M3 11l18-8-8 18-2-8z",
  photo: "M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4M9 9h.01",
  sun: "M12 7a5 5 0 110 10 5 5 0 010-10zM12 2v2M12 20v2M4 12H2M22 12h-2",
  phoneZ: "M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z",
  logoutAlt: "M10 4H5v16h5M15 8l5 4-5 4M20 12H9",
  lock2: "M6 11h12v10H6zM8 11V7a4 4 0 018 0v4",
  flag: "M5 21V4M5 4h12l-2 4 2 4H5",
  alert: "M12 3l10 18H2zM12 10v5M12 18h.01",
  checkCircle: "M9 12l2 2 4-4M12 3a9 9 0 110 18 9 9 0 010-18z",
  tag: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  book: "M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11",
  play: "M8 5v14l11-7z",
  swap: "M7 7h13l-4-4M17 17H4l4 4",
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  users: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 3.5a4 4 0 010 7.5M22 21a7 7 0 00-4-6.3",
  peso: "M12 3v18M17 7.5C16 6 14.3 5 12 5c-2.8 0-4.5 1.4-4.5 3.3 0 4.4 9 2.4 9 7 0 1.9-1.9 3.7-4.5 3.7-2.4 0-4.2-1-5-2.5",
  ban: "M12 3a9 9 0 110 18 9 9 0 010-18zM5.6 5.6l12.8 12.8",
  pinRing: "M12 21s-7-6.2-7-12a7 7 0 1114 0c0 5.8-7 12-7 12zM12 6.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z",
  locate: "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  navArrow: "M4 12l16-8-6 16-3-7z",
  giftBox: "M3 9h18v4H3zM5 13h14v8H5zM12 9v12",
  flag2: "M5 21V4h11l-1.5 4L16 12H5",
  tool: "M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z",
  device: "M7 3h10v18H7zM11 18h2",
  // service groups (B1 · Home tiles, C · Categories)
  aircon: "M12 2v20M4.9 7l14.2 10M4.9 17L19.1 7M9 4l3 2 3-2M9 20l3-2 3 2",
  drop: "M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z",
  washer: "M4 3h16v18H4zM4 7h16M12 10a4 4 0 110 8 4 4 0 010-8zM7 5h.01",
  car: "M5 17h14M5 17v2M19 17v2M3 13l2-6h14l2 6v4H3zM7 13h.01M17 13h.01",
  sofa: "M4 11V8a2 2 0 012-2h12a2 2 0 012 2v3M2 12a2 2 0 014 0v2h12v-2a2 2 0 014 0v6H2zM5 18v2M19 18v2",
  hammer: "M14 4l6 6-3 3-6-6zM11 7L3 15l3 3 8-8",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, d, size = 24, color = "currentColor", width = 2, fill = "none" }: {
  name?: IconName; d?: string; size?: number; color?: string; width?: number; fill?: string;
}) {
  const path = d ?? (name ? ICONS[name] : "");
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...HIDDEN}>
      <Path d={path} fill={fill} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
