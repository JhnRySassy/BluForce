export { formatPHP as peso, BOOKING_STATUS_LABEL } from "@bluforce/shared";

const tz = "Asia/Manila";
const d = (iso: string) => new Date(iso);
const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** 9:12 AM */
export const time = (iso: string) => d(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
/** Dec 8 */
export const shortDate = (iso: string) => d(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz });
/** Sat, Dec 8 */
export const dayDate = (iso: string) => d(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
/** "Sat, Dec 8 · 9:00 AM" (design G4/G6/P3), or "As soon as possible". */
export const when = (iso: string | null | undefined) => (iso ? `${dayDate(iso)} · ${time(iso)}` : "As soon as possible");
/** "Dec 8 · 10:00 AM" */
export const whenShort = (iso: string | null | undefined) => (iso ? `${shortDate(iso)} · ${time(iso)}` : "ASAP");
/** "Today · 9:00 AM" / "Tue, Dec 11 · 2:00 PM" (I1 Bookings rows). */
export function whenRelative(iso: string | null | undefined) {
  if (!iso) return "As soon as possible";
  const x = d(iso), now = new Date();
  if (sameDay(x, now)) return `Today · ${time(iso)}`;
  const tmr = new Date(now.getTime() + 86_400_000);
  if (sameDay(x, tmr)) return `Tomorrow · ${time(iso)}`;
  return `${dayDate(iso)} · ${time(iso)}`;
}
/** "2 min ago", "1 hr ago", "Yesterday", "Nov 22" (I2/I5). */
export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - d(iso).getTime()) / 1000);
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400 && sameDay(d(iso), new Date())) return `${Math.floor(s / 3600)} hr ago`;
  if (sameDay(d(iso), new Date(Date.now() - 86_400_000))) return "Yesterday";
  return shortDate(iso);
}
/** Inbox time column: "9:00", "Mon", "Nov 24". */
export function stamp(iso: string) {
  const x = d(iso), now = new Date();
  if (sameDay(x, now)) return x.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: false, timeZone: tz });
  if (now.getTime() - x.getTime() < 6 * 86_400_000) return x.toLocaleDateString("en-US", { weekday: "short", timeZone: tz });
  return shortDate(iso);
}
/** "Mark Anthony R." from "Mark Anthony Reyes"; keeps a short name as is. */
export function shortName(n: string | null | undefined) {
  if (!n) return "";
  const parts = n.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? "";
  const last = parts[parts.length - 1]!;
  if (/^[A-Z]\.$/.test(last)) return n.trim();
  return `${parts.slice(0, -1).join(" ")} ${last[0]}.`;
}
export const firstName = (n: string | null | undefined) => (n ?? "").trim().split(/\s+/)[0] ?? "";
/** "1.2 km" */
export const km = (n: number | null | undefined) => (n == null ? "" : `${n < 10 ? n.toFixed(1) : Math.round(n)} km`);
/** ₱ without decimals for whole pesos (design: "₱1,600"). */
export const pesoWhole = (cents: number) => `₱${Math.round(cents / 100).toLocaleString("en-US")}`;
/** ₱ with centavos only when there are any: "₱350", "₱297.50" (money that must add up exactly). */
export const pesoExact = (cents: number) => {
  const v = Math.round(cents) / 100;
  return `₱${v.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
/** "+₱2,083" / "−₱3,500" */
export const signed = (cents: number) => `${cents < 0 ? "−" : "+"}${pesoWhole(Math.abs(cents))}`;
/** "02:14" / "1:02:14" */
export function clock(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p = (x: number) => String(x).padStart(2, "0");
  return h ? `${p(h)}:${p(m)}:${p(sec)}` : `${p(m)}:${p(sec)}`;
}
/** "Today 10:46 AM", "Yesterday", "Dec 7" (P6 Recent, P6c payouts). */
export function dayTime(iso: string) {
  const x = d(iso), now = new Date(), y = new Date(now.getTime() - 86_400_000);
  if (sameDay(x, now)) return `Today ${time(iso)}`;
  if (sameDay(x, y)) return "Yesterday";
  return shortDate(iso);
}
