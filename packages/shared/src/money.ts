import { CURRENCY } from "./constants";

/** Immutable money value object. Amounts are integer centavos to avoid floating-point errors. */
export class Money {
  private constructor(public readonly cents: number) {
    if (!Number.isInteger(cents)) throw new Error("Money must be a whole number of centavos.");
  }
  static ofCents(cents: number): Money { return new Money(Math.round(cents)); }
  static ofPesos(pesos: number): Money { return new Money(Math.round(pesos * 100)); }
  static zero(): Money { return new Money(0); }

  add(other: Money): Money { return new Money(this.cents + other.cents); }
  subtract(other: Money): Money { return new Money(this.cents - other.cents); }
  /** Basis-point percentage, rounded half up (1500 bps = 15%). */
  percent(bps: number): Money { return new Money(Math.round((this.cents * bps) / 10_000)); }
  times(n: number): Money { return new Money(Math.round(this.cents * n)); }
  max(other: Money): Money { return this.cents >= other.cents ? this : other; }
  min(other: Money): Money { return this.cents <= other.cents ? this : other; }
  isNegative(): boolean { return this.cents < 0; }
  equals(other: Money): boolean { return this.cents === other.cents; }
  format(): string { return formatPHP(this.cents); }
  toJSON(): number { return this.cents; }
}

export function formatPHP(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  const pesos = cents / 100;
  return new Intl.NumberFormat("en-PH", {
    style: "currency", currency: CURRENCY,
    minimumFractionDigits: Number.isInteger(pesos) ? 0 : 2, maximumFractionDigits: 2,
  }).format(pesos);
}
