import { describe, expect, it } from "vitest";
import { buildTrend, type TrendRow } from "../src/services/admin/overviewTrend";

const row = (
  at: Date,
  status = "PAID",
  total = 100_000,
  service = 5_000,
  platform = 10_000,
): TrendRow => ({
  createdAt: at.toISOString(),
  status,
  totalCents: total,
  serviceFeeCents: service,
  platformFeeCents: platform,
});

describe("buildTrend", () => {
  // local-time dates so the day/hour buckets don't depend on the machine's timezone
  const now = new Date(2026, 11, 18, 15, 30);
  const since = new Date(2026, 11, 12, 15, 30); // 7d window

  it("buckets by day, counts every booking but only money from paid ones", () => {
    const t = buildTrend(
      [
        row(new Date(2026, 11, 18, 9, 0)),
        row(new Date(2026, 11, 18, 10, 0), "CANCELLED"),
        row(new Date(2026, 11, 14, 12, 0)),
      ],
      now,
      since,
      false,
    );
    const last = t.series.at(-1)!;
    expect(last.label).toBe("2026-12-18");
    expect(last.bookings).toBe(2);
    expect(last.gmvCents).toBe(100_000);
    expect(last.revenueCents).toBe(15_000);
    expect(t.series.find((p) => p.label === "2026-12-14")!.bookings).toBe(1);
    expect(t.series).toHaveLength(7);
  });

  it("totals the equal-length window before as the previous period", () => {
    const t = buildTrend(
      [
        row(new Date(2026, 11, 8, 12, 0)), // inside previous window
        row(new Date(2026, 11, 9, 12, 0), "CANCELLED"),
        row(new Date(2026, 11, 1, 12, 0)), // older than previous window: ignored
      ],
      now,
      since,
      false,
    );
    expect(t.previous).toEqual({
      bookings: 2,
      gmvCents: 100_000,
      revenueCents: 15_000,
    });
  });

  it("buckets by hour for today", () => {
    const start = new Date(2026, 11, 18, 0, 0);
    const t = buildTrend(
      [row(new Date(2026, 11, 18, 9, 5)), row(new Date(2026, 11, 17, 9, 5))],
      now,
      start,
      true,
    );
    expect(t.series).toHaveLength(16); // 00:00 … 15:00
    expect(t.series.find((p) => p.label === "09")!.bookings).toBe(1);
    expect(t.previous.bookings).toBe(1);
  });
});
