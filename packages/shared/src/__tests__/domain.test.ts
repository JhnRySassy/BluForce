import { describe, expect, it } from "vitest";
import { BookingStateMachine, InvalidTransitionError, Money, PricingCalculator, roleCan } from "../index";

describe("BookingStateMachine", () => {
  const sm = new BookingStateMachine();
  it("lets a pro accept a matching booking", () => expect(sm.can("MATCHING", "ACCEPTED", "pro")).toBe(true));
  it("blocks a customer from completing for the pro", () => expect(() => sm.assert("IN_PROGRESS", "AWAITING_CONFIRMATION", "customer")).toThrow(InvalidTransitionError));
  it("lets customers cancel until the pro arrives", () => {
    expect(sm.customerCanCancel("EN_ROUTE")).toBe(true);
    expect(sm.customerCanCancel("ARRIVED")).toBe(false);
  });
  it("lets a customer dispute from ARRIVED but not from a closed booking", () => {
    expect(sm.can("ARRIVED", "DISPUTED", "customer")).toBe(true);
    expect(sm.can("CANCELLED", "DISPUTED", "customer")).toBe(false);
    expect(sm.can("PAID", "DISPUTED", "customer")).toBe(false);
  });
  it("lets the system re-match a job after a pro cancels, even when already on the way", () => {
    expect(sm.can("EN_ROUTE", "MATCHING", "system")).toBe(true);
    expect(sm.can("RESCHEDULE_REQUESTED", "MATCHING", "system")).toBe(true);
  });
  it("treats PAID as terminal", () => expect(sm.isTerminal("PAID")).toBe(true));
});

describe("PricingCalculator", () => {
  const p = new PricingCalculator();
  it("matches the design example: ₱1,100 × 2 + ₱199 fee", () => {
    const q = p.quote({ unitPriceCents: 110_000, quantity: 2, serviceFeeCents: 19_900, platformFeeBps: 1500 });
    expect(q).toMatchObject({ jobPriceCents: 220_000, totalCents: 239_900, platformFeeCents: 33_000, proEarningsCents: 187_000 });
  });
  it("never lets a promo change the pro's earnings", () => {
    const q = p.quote({ unitPriceCents: 59_900, quantity: 1, serviceFeeCents: 19_900, platformFeeBps: 1500, promo: { kind: "fixed", valueCents: 10_000 } });
    expect(q.discountCents).toBe(10_000);
    expect(q.proEarningsCents).toBe(50_915);
  });
  it("caps percent promos", () => {
    const q = p.quote({ unitPriceCents: 200_000, quantity: 1, serviceFeeCents: 0, platformFeeBps: 1500, promo: { kind: "percent", valueBps: 2000, maxDiscountCents: 15_000 } });
    expect(q.discountCents).toBe(15_000);
  });
  it("never goes below zero with credits", () => {
    const q = p.quote({ unitPriceCents: 10_000, quantity: 1, serviceFeeCents: 0, platformFeeBps: 1500, creditsCents: 99_999 });
    expect(q.totalCents).toBe(0);
  });
});

describe("Money & roles", () => {
  it("formats pesos", () => expect(Money.ofCents(239_900).format()).toContain("2,399"));
  it("finance can approve payouts but not verify pros", () => {
    expect(roleCan("finance", "payouts.approve")).toBe(true);
    expect(roleCan("finance", "pros.verify")).toBe(false);
  });
});
