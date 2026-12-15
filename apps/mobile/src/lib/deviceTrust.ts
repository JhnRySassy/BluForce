import type { Session } from "@supabase/supabase-js";
import { ChunkedSecureStorage } from "./secureStorage";

/**
 * "Remember this device": a one-time code is only asked on a device we haven't verified yet.
 * - Verified with "Remember this device" → trusted for TRUST_DAYS days.
 * - Verified without it → trusted only for that sign-in session (so an app restart doesn't ask again).
 */
const store = new ChunkedSecureStorage();
const TRUST_DAYS = 30;
const key = (uid: string) => `bf.trust.${uid}`;

interface Record_ {
  until: number | null;
  sessions: string[];
}

/** Flags that tell the auth provider to ignore sign-in events caused by a password reset code. */
export const authFlags = { recovery: false };

function sessionId(s: Session): string | null {
  try {
    const part = s.access_token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(globalThis.atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4))) as { session_id?: string };
    return json.session_id ?? null;
  } catch {
    return null;
  }
}

async function read(uid: string): Promise<Record_ | null> {
  try {
    const raw = await store.getItem(key(uid));
    return raw ? (JSON.parse(raw) as Record_) : null;
  } catch {
    return null;
  }
}

let pending: { remember: boolean } | null = null;

export const deviceTrust = {
  /** Call right before verifying a code; the next session that arrives is trusted. */
  begin(remember: boolean) {
    pending = { remember };
  },
  cancel() {
    pending = null;
  },
  async isTrusted(s: Session): Promise<boolean> {
    const uid = s.user.id;
    const sid = sessionId(s);
    if (pending) {
      const { remember } = pending;
      pending = null;
      const prev = await read(uid);
      const rec: Record_ = {
        until: remember ? Date.now() + TRUST_DAYS * 86_400_000 : (prev?.until ?? null),
        sessions: sid ? [...(prev?.sessions ?? []), sid].slice(-5) : (prev?.sessions ?? []),
      };
      await store.setItem(key(uid), JSON.stringify(rec)).catch(() => undefined);
      return true;
    }
    const rec = await read(uid);
    if (!rec) return false;
    if (rec.until && rec.until > Date.now()) return true;
    return !!sid && rec.sessions.includes(sid);
  },
};
