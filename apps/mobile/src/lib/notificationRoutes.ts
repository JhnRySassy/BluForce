/** Maps the API template's `screen` key + data to an app route. */
export function routeFor(screen: string, data: Record<string, unknown>): string | null {
  const id = typeof data.bookingId === "string" ? data.bookingId : null;
  switch (screen) {
    case "booking": case "receipt": return id ? `/booking/${id}` : "/bookings";
    case "chat": return id ? `/chat/${id}` : "/inbox";
    case "inbox": case "promos": return "/inbox";
    case "pro/request": case "pro/home": case "pro/approved": return "/pro";
    case "pro/job": case "pro/reschedule": return id ? `/pro/job/${id}` : "/pro/jobs";
    case "pro/jobs": return "/pro/jobs";
    case "pro/payouts": return "/pro/earnings";
    case "pro/documents": case "pro/verify": return "/pro/verify";
    case "pro/standards": return "/pro/settings";
    default: return null;
  }
}
