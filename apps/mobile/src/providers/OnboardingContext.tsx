import { createContext, useContext, useState, type ReactNode } from "react";
import type { ProfileDTO } from "@bluforce/shared";
import { api } from "@/lib/api";
import { useAuth } from "./AuthProvider";

interface Draft { customer: boolean; pro: boolean; firstName: string; lastName: string; middleName: string; suffix: string }
/** "Juan" + "Santos" + "Dela Cruz" + "Jr." → "Juan Santos Dela Cruz Jr." */
export const fullNameOf = (d: Pick<Draft, "firstName" | "lastName" | "middleName" | "suffix">) => [d.firstName, d.middleName, d.lastName, d.suffix].map((x) => x.trim()).filter(Boolean).join(" ");
interface Value { draft: Draft; set: (p: Partial<Draft>) => void; finish: () => Promise<void> }
const Ctx = createContext<Value | null>(null);

/**
 * Holds choices across the onboarding steps and commits them at the end.
 * Saving the name is what completes onboarding, so it happens last.
 */
export function OnboardingProvider({ children, initialPro }: { children: ReactNode; initialPro: boolean }) {
  const { profile, setProfile } = useAuth();
  const [draft, setDraft] = useState<Draft>({ customer: !initialPro, pro: initialPro, firstName: "", lastName: "", middleName: "", suffix: "" });
  const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  async function finish() {
    await api.patch<ProfileDTO>("/me", { fullName: fullNameOf(draft) });
    let me = await api.post<ProfileDTO>("/me/roles", { role: draft.pro && !draft.customer ? "pro" : "customer" });
    if (draft.pro && draft.customer) {
      await api.post<ProfileDTO>("/me/roles", { role: "pro" });       // starts the Pro application
      me = await api.patch<ProfileDTO>("/me", { activeMode: "customer" }); // design: start with the customer profile
    }
    setProfile(me);
  }
  return <Ctx.Provider value={{ draft, set, finish }}>{children}</Ctx.Provider>;
}
export function useOnboarding() { const v = useContext(Ctx); if (!v) throw new Error("useOnboarding outside provider"); return v; }
