/** Bookings reduced to what the Overview trend needs. */
export interface TrendRow {
  createdAt: string;
  status: string;
  totalCents: number;
  serviceFeeCents: number;
  platformFeeCents: number;
}

export interface TrendPoint {
  /** "HH" for the "today" range, "YYYY-MM-DD" otherwise (server local time). */
  label: string;
  bookings: number;
  gmvCents: number;
  revenueCents: number;
}

export interface Trend {
  /** Same-length window immediately before the current one, for "vs previous" deltas. */
  previous: { bookings: number; gmvCents: number; revenueCents: number };
  series: TrendPoint[];
}

const PAID = new Set(["COMPLETED", "PAID"]);
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Buckets bookings into hours ("today") or days (7d / 30d) for the current window
 * [since, now] and totals the equal-length window before it. GMV and revenue only count
 * COMPLETED / PAID bookings, like the headline numbers; bookings count every status.
 */
export function buildTrend(
  rows: TrendRow[],
  now: Date,
  since: Date,
  hourly: boolean,
): Trend {
  const prevSince = new Date(
    since.getTime() - (now.getTime() - since.getTime()),
  );
  const key = (d: Date) =>
    hourly
      ? pad(d.getHours())
      : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const buckets = new Map<string, TrendPoint>();
  const cursor = new Date(since);
  if (hourly) cursor.setMinutes(0, 0, 0);
  else cursor.setHours(0, 0, 0, 0);
  while (cursor.getTime() <= now.getTime()) {
    const label = key(cursor);
    buckets.set(label, { label, bookings: 0, gmvCents: 0, revenueCents: 0 });
    if (hourly) cursor.setHours(cursor.getHours() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }

  const previous = { bookings: 0, gmvCents: 0, revenueCents: 0 };
  for (const r of rows) {
    const t = new Date(r.createdAt);
    const paid = PAID.has(r.status);
    const revenue = r.serviceFeeCents + r.platformFeeCents;
    if (t >= since && t <= now) {
      const b = buckets.get(key(t));
      if (!b) continue;
      b.bookings += 1;
      if (paid) {
        b.gmvCents += r.totalCents;
        b.revenueCents += revenue;
      }
    } else if (t >= prevSince && t < since) {
      previous.bookings += 1;
      if (paid) {
        previous.gmvCents += r.totalCents;
        previous.revenueCents += revenue;
      }
    }
  }
  return { previous, series: [...buckets.values()] };
}
