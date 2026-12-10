import type { NotificationDTO } from "@bluforce/shared";
import type { Href } from "expo-router";
import type { IconName } from "@/design/Icon";
import { C } from "@/design/tokens";
import { routeFor } from "./notificationRoutes";

export type NotifGroup = "Bookings" | "Payments" | "Promos" | "Jobs" | "Account";
interface Look { icon: IconName; bg: string; fg: string; group: NotifGroup }

/** Icon tile colors per message kind, as drawn on I5 / P2b / I2 Updates. */
const LOOKS: Record<string, Look> = {
  pro_en_route: { icon: "pin", bg: C.infoBg, fg: C.blue, group: "Bookings" },
  pro_arrived: { icon: "pin", bg: C.infoBg, fg: C.blue, group: "Bookings" },
  booking_confirmed: { icon: "check", bg: C.okBg, fg: C.ok, group: "Bookings" },
  job_done_confirm: { icon: "check", bg: C.okBg, fg: C.ok, group: "Bookings" },
  extra_work_requested: { icon: "tool", bg: C.warnBg, fg: C.amber, group: "Bookings" },
  booking_cancelled: { icon: "close", bg: C.badBg, fg: C.bad, group: "Bookings" },
  booking_no_pro: { icon: "clock", bg: C.warnBg, fg: C.warn, group: "Bookings" },
  reschedule_decided: { icon: "calendar", bg: C.infoBg, fg: C.blue, group: "Bookings" },
  new_message: { icon: "chat", bg: C.infoBg, fg: C.blue, group: "Bookings" },
  refund_issued: { icon: "wallet", bg: "#F1E8FF", fg: "#7A3FD1", group: "Payments" },
  payment_failed: { icon: "alert", bg: C.badBg, fg: C.bad, group: "Payments" },
  credit_added: { icon: "tag", bg: C.badBg, fg: C.bad, group: "Promos" },
  dispute_update: { icon: "flag", bg: C.infoBg, fg: C.blue, group: "Account" },
  admin_message: { icon: "bell", bg: C.infoBg, fg: C.blue, group: "Account" },
  data_export_requested: { icon: "download", bg: "#E2F4FB", fg: "#0B7FAB", group: "Account" },
  // pro
  job_request: { icon: "bolt", bg: C.volt, fg: C.night, group: "Jobs" },
  extra_work_decided: { icon: "check", bg: "#0F2A1E", fg: C.pGreen, group: "Jobs" },
  reschedule_requested: { icon: "calendar", bg: C.p2, fg: C.volt, group: "Jobs" },
  job_removed: { icon: "close", bg: "#3A1418", fg: "#FF8A8F", group: "Jobs" },
  payout_sent: { icon: "wallet", bg: C.p2, fg: C.volt, group: "Payments" },
  payout_on_hold: { icon: "clock", bg: C.p2, fg: C.caution, group: "Payments" },
  document_expiring: { icon: "doc", bg: C.p2, fg: C.caution, group: "Account" },
  pro_approved: { icon: "shield", bg: "#0F2A1E", fg: C.pGreen, group: "Account" },
  pro_action_needed: { icon: "alert", bg: "#3A1418", fg: "#FF8A8F", group: "Account" },
  pro_warning: { icon: "flag", bg: C.p2, fg: C.caution, group: "Account" },
  pro_suspended: { icon: "ban", bg: "#3A1418", fg: "#FF8A8F", group: "Account" },
};
export function lookOf(n: NotificationDTO): Look { return LOOKS[n.kind] ?? { icon: "bell", bg: C.infoBg, fg: C.blue, group: "Account" }; }
export function hrefOf(n: NotificationDTO): Href | null {
  const r = typeof n.data.screen === "string" ? routeFor(n.data.screen, n.data) : null;
  return (r as Href) ?? null;
}
export const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();
