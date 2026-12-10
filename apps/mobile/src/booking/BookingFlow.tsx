import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { BookingDraft } from "./BookingDraft";

interface Value { draft: BookingDraft; update: (fn: (d: BookingDraft) => BookingDraft) => void; reset: () => void }
const Ctx = createContext<Value | null>(null);

/** Keeps the booking draft alive across D → E/F → G1 → G2 → G3 (→ I20) → G4. */
export function BookingFlowProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState(() => new BookingDraft());
  const value = useMemo(() => ({ draft, update: (fn: (d: BookingDraft) => BookingDraft) => setDraft((d) => fn(d)), reset: () => setDraft(new BookingDraft()) }), [draft]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useBookingFlow() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBookingFlow must be used inside BookingFlowProvider");
  return v;
}
