import type { BookingStatus } from "@bluforce/shared";
import type { Tone } from "./ui";
export function bookingTone(s: BookingStatus): Tone {
  if (s === "PAID" || s === "COMPLETED") return "ok";
  if (s === "CANCELLED" || s === "EXPIRED" || s === "DISPUTED") return "bad";
  if (s === "MATCHING" || s === "REQUESTED" || s === "AWAITING_CONFIRMATION" || s === "EXTRA_WORK_PENDING" || s === "RESCHEDULE_REQUESTED") return "warn";
  return "info";
}
