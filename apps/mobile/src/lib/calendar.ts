import { Linking } from "react-native";

/** G6 · Add to calendar: opens a prefilled calendar event (Google Calendar on Android/web, the browser handles iOS). */
export function addToCalendar(title: string, startIso: string | null, minutes: number, details: string, location: string) {
  const start = startIso ? new Date(startIso) : new Date(Date.now() + 45 * 60_000);
  const end = new Date(start.getTime() + minutes * 60_000);
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${f(start)}/${f(end)}&details=${encodeURIComponent(details)}&location=${encodeURIComponent(location)}`;
  return Linking.openURL(url);
}
