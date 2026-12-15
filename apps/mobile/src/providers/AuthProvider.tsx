import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { approvedSeenKey } from "@/lib/proFlags";
import type { Session } from "@supabase/supabase-js";
import type { ProfileDTO } from "@bluforce/shared";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { registerForPush } from "@/lib/push";
import { registerDevice } from "@/lib/device";
import { authFlags, deviceTrust } from "@/lib/deviceTrust";

/**
 * loading     → restoring the saved session
 * signed_out  → auth screens
 * mfa         → signed in at aal1 but the user enrolled TOTP, so a code is required
 * verify_device → signed in with a password on a device we haven’t verified: a one-time code is required
 * onboarding  → signed in, profile has no name yet (role → permissions → profile → location)
 * error       → signed in, but the API couldn’t load the account (shown with the reason + retry)
 * ready       → signed in and set up; `profile.activeMode` decides Customer vs Pro
 */
export type AuthStage = "loading" | "signed_out" | "mfa" | "verify_device" | "onboarding" | "error" | "ready";

interface AuthValue {
  stage: AuthStage; session: Session | null; profile: ProfileDTO | null; error: string | null;
  reloadProfile: () => Promise<ProfileDTO | null>;
  setProfile: (p: ProfileDTO) => void;
  switchMode: (mode: "customer" | "pro") => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [stage, setStage] = useState<AuthStage>("loading");
  const [error, setError] = useState<string | null>(null);
  // True right after an explicit sign-in (not a restored session): a registered Pro logging in goes straight to P2.
  const freshLogin = useRef(false);
  const hadSession = useRef(false);

  const resolve = useCallback(async (s: Session | null): Promise<ProfileDTO | null> => {
    setSession(s);
    if (!s) { setProfile(null); setStage("signed_out"); return null; }
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") { setStage("mfa"); return null; }
    if (!(await deviceTrust.isTrusted(s))) { setStage("verify_device"); return null; }
    try {
      const me = await api.get<ProfileDTO>("/me");
      if (freshLogin.current && (me.proStatus === "approved" || me.proStatus === "suspended")) {
        await AsyncStorage.setItem(approvedSeenKey(me.id), "1").catch(() => undefined);
      }
      freshLogin.current = false;
      setProfile(me); setError(null);
      setStage(me.fullName ? "ready" : "onboarding");
      if (me.fullName) { void registerForPush().catch(() => undefined); void registerDevice().catch(() => undefined); }
      return me;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t load your account.");
      setStage("error");
      return null;
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { hadSession.current = !!data.session; return resolve(data.session); });
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "TOKEN_REFRESHED") { setSession(s); return; }
      if (event === "PASSWORD_RECOVERY" || authFlags.recovery) { setSession(s); return; }
      if (event === "SIGNED_IN" && !hadSession.current) freshLogin.current = true;
      hadSession.current = !!s;
      // Defer so we don't call Supabase inside its own callback.
      setTimeout(() => void resolve(s), 0);
    });
    return () => data.subscription.unsubscribe();
  }, [resolve]);

  const reloadProfile = useCallback(async () => resolve((await supabase.auth.getSession()).data.session), [resolve]);
  const switchMode = useCallback(async (mode: "customer" | "pro") => {
    const p = mode === "pro" && !profile?.isPro ? await api.post<ProfileDTO>("/me/roles", { role: "pro" }) : await api.patch<ProfileDTO>("/me", { activeMode: mode });
    setProfile(p);
  }, [profile?.isPro]);
  const signOut = useCallback(async () => { await supabase.auth.signOut(); }, []);
  const set = useCallback((p: ProfileDTO) => { setProfile(p); setStage(p.fullName ? "ready" : "onboarding"); }, []);

  const value = useMemo(() => ({ stage, session, profile, error, reloadProfile, setProfile: set, switchMode, signOut }), [stage, session, profile, error, reloadProfile, set, switchMode, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
