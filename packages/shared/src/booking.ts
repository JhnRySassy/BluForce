/**
 * Booking status — one enum shared by the customer app, the pro app and the admin dashboard.
 * Mirrors the `booking_status` Postgres enum.
 */
export const BookingStatus = {
  REQUESTED: "REQUESTED",
  MATCHING: "MATCHING",
  ACCEPTED: "ACCEPTED",
  RESCHEDULE_REQUESTED: "RESCHEDULE_REQUESTED",
  EN_ROUTE: "EN_ROUTE",
  ARRIVED: "ARRIVED",
  IN_PROGRESS: "IN_PROGRESS",
  EXTRA_WORK_PENDING: "EXTRA_WORK_PENDING",
  AWAITING_CONFIRMATION: "AWAITING_CONFIRMATION",
  COMPLETED: "COMPLETED",
  PAID: "PAID",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
  DISPUTED: "DISPUTED",
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];
export const BOOKING_STATUSES = Object.values(BookingStatus) as BookingStatus[];

export type ActorRole = "customer" | "pro" | "admin" | "system";

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  REQUESTED: "Waiting for payment",
  MATCHING: "Finding a pro",
  ACCEPTED: "Pro assigned",
  RESCHEDULE_REQUESTED: "New time requested",
  EN_ROUTE: "Pro on the way",
  ARRIVED: "Pro arrived",
  IN_PROGRESS: "Job in progress",
  EXTRA_WORK_PENDING: "Extra work needs approval",
  AWAITING_CONFIRMATION: "Confirm the job is done",
  COMPLETED: "Completed",
  PAID: "Paid",
  CANCELLED: "Cancelled",
  EXPIRED: "No pro available",
  DISPUTED: "Under review",
};

/** Statuses in which a booking is still "live" for the customer and the pro. */
export const ACTIVE_STATUSES: readonly BookingStatus[] = [
  "REQUESTED", "MATCHING", "ACCEPTED", "RESCHEDULE_REQUESTED", "EN_ROUTE", "ARRIVED",
  "IN_PROGRESS", "EXTRA_WORK_PENDING", "AWAITING_CONFIRMATION", "DISPUTED",
];
export const TERMINAL_STATUSES: readonly BookingStatus[] = ["PAID", "CANCELLED", "EXPIRED"];

type Rule = { to: BookingStatus; by: readonly ActorRole[] };

/** Allowed transitions and who may trigger them. Admin may also force any non-terminal move via `force`. */
const TRANSITIONS: Record<BookingStatus, readonly Rule[]> = {
  REQUESTED: [
    { to: "MATCHING", by: ["system"] },
    { to: "CANCELLED", by: ["customer", "admin", "system"] },
  ],
  MATCHING: [
    { to: "ACCEPTED", by: ["pro", "system"] },
    { to: "EXPIRED", by: ["system"] },
    { to: "CANCELLED", by: ["customer", "admin"] },
  ],
  ACCEPTED: [
    { to: "EN_ROUTE", by: ["pro"] },
    { to: "RESCHEDULE_REQUESTED", by: ["customer"] },
    { to: "MATCHING", by: ["admin", "system"] },
    { to: "CANCELLED", by: ["customer", "pro", "admin"] },
  ],
  RESCHEDULE_REQUESTED: [
    { to: "ACCEPTED", by: ["pro", "customer", "system"] },
    { to: "MATCHING", by: ["admin", "system"] },
    { to: "CANCELLED", by: ["customer", "pro", "admin"] },
  ],
  EN_ROUTE: [
    { to: "ARRIVED", by: ["pro"] },
    { to: "MATCHING", by: ["admin", "system"] },
    { to: "CANCELLED", by: ["customer", "pro", "admin"] },
  ],
  ARRIVED: [
    { to: "IN_PROGRESS", by: ["pro"] },
    { to: "DISPUTED", by: ["customer", "admin"] },
    { to: "CANCELLED", by: ["pro", "admin"] },
  ],
  IN_PROGRESS: [
    { to: "EXTRA_WORK_PENDING", by: ["pro"] },
    { to: "AWAITING_CONFIRMATION", by: ["pro"] },
    { to: "DISPUTED", by: ["customer", "pro", "admin"] },
  ],
  EXTRA_WORK_PENDING: [
    { to: "IN_PROGRESS", by: ["customer", "pro", "admin", "system"] },
    { to: "DISPUTED", by: ["customer", "admin"] },
  ],
  AWAITING_CONFIRMATION: [
    { to: "COMPLETED", by: ["customer", "admin", "system"] },
    { to: "DISPUTED", by: ["customer", "admin"] },
  ],
  COMPLETED: [{ to: "PAID", by: ["system", "admin"] }],
  DISPUTED: [
    { to: "COMPLETED", by: ["admin"] },
    { to: "CANCELLED", by: ["admin"] },
  ],
  PAID: [],
  CANCELLED: [],
  EXPIRED: [],
};

export class InvalidTransitionError extends Error {
  constructor(public readonly from: BookingStatus, public readonly to: BookingStatus, public readonly actor: ActorRole) {
    super(`A ${actor} cannot move a booking from ${from} to ${to}.`);
    this.name = "InvalidTransitionError";
  }
}

/** Encapsulates the booking lifecycle rules. Pure and side-effect free, so it is safe on every client. */
export class BookingStateMachine {
  constructor(private readonly table: Record<BookingStatus, readonly Rule[]> = TRANSITIONS) {}

  allowedNext(from: BookingStatus, actor: ActorRole): BookingStatus[] {
    return this.table[from].filter((r) => r.by.includes(actor)).map((r) => r.to);
  }

  can(from: BookingStatus, to: BookingStatus, actor: ActorRole): boolean {
    return this.table[from].some((r) => r.to === to && r.by.includes(actor));
  }

  assert(from: BookingStatus, to: BookingStatus, actor: ActorRole): void {
    if (!this.can(from, to, actor)) throw new InvalidTransitionError(from, to, actor);
  }

  isTerminal(status: BookingStatus): boolean {
    return TERMINAL_STATUSES.includes(status);
  }

  /** Customers may cancel until the pro has arrived. */
  customerCanCancel(status: BookingStatus): boolean {
    return this.can(status, "CANCELLED", "customer");
  }
}

export const bookingStateMachine = new BookingStateMachine();
