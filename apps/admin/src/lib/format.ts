export { formatPHP as peso, BOOKING_STATUS_LABEL } from "@bluforce/shared";
export const dt = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
export const d = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleDateString("en-PH", { dateStyle: "medium" })
    : "—";
export function statusTone(s: string): "ok" | "warn" | "bad" | "info" | "mute" {
  if (
    [
      "PAID",
      "COMPLETED",
      "approved",
      "published",
      "sent",
      "paid",
      "resolved",
      "active",
      "succeeded",
      "cash_collected",
    ].includes(s)
  )
    return "ok";
  if (
    [
      "MATCHING",
      "REQUESTED",
      "EXTRA_WORK_PENDING",
      "RESCHEDULE_REQUESTED",
      "AWAITING_CONFIRMATION",
      "submitted",
      "in_review",
      "action_needed",
      "requested",
      "on_hold",
      "pending",
      "flagged",
      "cash_due",
      "deletion_requested",
    ].includes(s)
  )
    return "warn";
  if (
    [
      "DISPUTED",
      "CANCELLED",
      "failed",
      "rejected",
      "suspended",
      "open",
      "deactivated",
      "hidden",
    ].includes(s)
  )
    return "bad";
  if (
    [
      "ACCEPTED",
      "EN_ROUTE",
      "ARRIVED",
      "IN_PROGRESS",
      "approved_payout",
    ].includes(s)
  )
    return "info";
  return "mute";
}
