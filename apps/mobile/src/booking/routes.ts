import { router, type Href } from "expo-router";
import type { BookingDTO, BookingStatus } from "@bluforce/shared";

/** Where a booking opens, by status — the routing the Customer journey flow draws (I1 → H1 / H3 / H4 / I8 / G5). */
export function customerRouteFor(b: Pick<BookingDTO, "id" | "status">): Href {
  const s: BookingStatus = b.status;
  switch (s) {
    case "REQUESTED": case "MATCHING": return `/matching/${b.id}`;
    case "EXPIRED": return `/no-pro/${b.id}`;
    case "EN_ROUTE": case "ARRIVED": return `/track/${b.id}`;
    case "IN_PROGRESS": case "EXTRA_WORK_PENDING": return `/in-progress/${b.id}`;
    case "AWAITING_CONFIRMATION": case "COMPLETED": case "PAID": case "DISPUTED": return `/done/${b.id}`;
    case "CANCELLED": return `/cancelled/${b.id}`;
    default: return `/booking/${b.id}`;
  }
}
export const openBooking = (b: Pick<BookingDTO, "id" | "status">) => router.push(customerRouteFor(b));

/** Pro side: upcoming jobs open P4b, live ones open P4 (Active job), finished ones open P6e (Job earnings). */
export function proRouteFor(b: Pick<BookingDTO, "id" | "status">): Href {
  switch (b.status) {
    case "ACCEPTED": return `/pro/upcoming/${b.id}`;
    case "RESCHEDULE_REQUESTED": return `/pro/reschedule/${b.id}`;
    case "EN_ROUTE": case "ARRIVED": case "IN_PROGRESS": case "EXTRA_WORK_PENDING": return `/pro/job/${b.id}`;
    case "AWAITING_CONFIRMATION": case "COMPLETED": case "PAID": return `/pro/earning/${b.id}`;
    case "DISPUTED": case "CANCELLED": case "EXPIRED": return `/pro/job/${b.id}`; // the job screen explains what happened
    default: return "/pro/jobs"; // MATCHING / REQUESTED: not this pro's job (any more)
  }
}
