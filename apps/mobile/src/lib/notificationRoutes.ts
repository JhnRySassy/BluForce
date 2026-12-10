/** Maps the API template's `screen` key + data to an app route (push taps, I5, P2b). */
export function routeFor(screen: string, data: Record<string, unknown>): string | null {
  const id = typeof data.bookingId === "string" ? data.bookingId : null;
  switch (screen) {
    case "booking": return id ? `/booking/${id}?open=1` : "/bookings";
    case "receipt": return id ? `/receipt/${id}` : "/bookings";
    case "chat": return id ? `/chat/${id}` : "/inbox";
    case "inbox": return "/inbox";
    case "promos": return "/promos";
    case "privacy": return "/privacy";
    case "support": return "/support";
    case "pro/request": return "/pro/request";
    case "pro/home": case "pro/approved": return "/pro";
    case "pro/job": return id ? `/pro/job/${id}` : "/pro/jobs";
    case "pro/reschedule": return id ? `/pro/reschedule/${id}` : "/pro/jobs";
    case "pro/jobs": return "/pro/jobs";
    case "pro/payouts": return "/pro/payouts";
    case "pro/earnings": return "/pro/earnings";
    case "pro/documents": return "/pro/documents";
    case "pro/verify": return "/pro/verify";
    case "pro/standards": return "/pro/standards";
    default: return null;
  }
}
