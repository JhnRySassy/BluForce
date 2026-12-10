import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { roleCan, type Permission } from "@bluforce/shared";
import { supabase } from "../lib/supabase";
import { api, ApiRequestError } from "../lib/api";
import type { AdminMe } from "../lib/types";

/**
 * Auth stages:
 *  signed_out → sign in with email + password
 *  mfa_enroll → first login: scan TOTP QR (admins must use MFA)
 *  mfa_verify → enter 6-digit code to reach aal2
 *  forbidden  → signed in, but not on the admin team
 *  error      → the API rejected the session for another reason (shown with the message)
 *  ready      → admin profile loaded
 */
export type Stage =
  | "loading"
  | "signed_out"
  | "mfa_enroll"
  | "mfa_verify"
  | "forbidden"
  | "error"
  | "ready";
interface AuthState {
  stage: Stage;
  session: Session | null;
  me: AdminMe | null;
  error: string | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  can: (p: Permission) => boolean;
}
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [stage, setStage] = useState<Stage>("loading");
  const [me, setMe] = useState<AdminMe | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session);
    if (!data.session) {
      setMe(null);
      setStage("signed_out");
      return;
    }
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      setStage(
        factors?.totp.some((f) => f.status === "verified")
          ? "mfa_verify"
          : "mfa_enroll",
      );
      return;
    }
    try {
      setMe(await api.get<AdminMe>("/admin/me"));
      setError(null);
      setStage("ready");
    } catch (e) {
      if (e instanceof ApiRequestError && e.code === "forbidden") {
        setStage("forbidden");
        return;
      }
      if (e instanceof ApiRequestError && e.code === "mfa_required") {
        setStage("mfa_verify");
        return;
      }
      setError(
        e instanceof ApiRequestError && e.status === 0
          ? `Can’t reach the API at ${import.meta.env.VITE_API_URL ?? "http://localhost:4000"}. Is npm run dev:api running?`
          : e instanceof Error
            ? e.message
            : "Unknown error",
      );
      setStage("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "TOKEN_REFRESHED") void refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);
  const can = useCallback(
    (p: Permission) => !!me && roleCan(me.adminRole, p),
    [me],
  );
  return (
    <Ctx.Provider value={{ stage, session, me, error, refresh, signOut, can }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
