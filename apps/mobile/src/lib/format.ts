export { formatPHP as peso, BOOKING_STATUS_LABEL } from "@bluforce/shared";
export const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-PH", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "As soon as possible");
export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
export const time = (iso: string) => new Date(iso).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
