/** Abstraction over time so services stay deterministic in tests. */
export interface Clock {
  now(): Date;
}
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
export class FixedClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
export const addMinutes = (d: Date, m: number) =>
  new Date(d.getTime() + m * 60_000);
export const addSeconds = (d: Date, s: number) =>
  new Date(d.getTime() + s * 1000);
export const addHours = (d: Date, h: number) =>
  new Date(d.getTime() + h * 3_600_000);
