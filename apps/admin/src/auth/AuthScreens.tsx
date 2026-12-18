import { useEffect, useState, type FormEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "../lib/supabase";
import { useAuth } from "./AuthProvider";

function Frame({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="center">
      <div className="auth card">
        <div className="d" style={{ fontSize: 20 }}>
          BLU<span style={{ color: "var(--blue)" }}>FORCE</span>{" "}
          <span className="lbl">Admin</span>
        </div>
        <h1 style={{ fontSize: 26 }}>{title}</h1>
        {sub && (
          <p className="mut" style={{ margin: 0 }}>
            {sub}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}
const msg = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setInfo(null);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/auth/reset`,
        });
        if (error) throw error;
        setInfo("If that email is on the team, a reset link is on its way.");
      }
    } catch (e) {
      setErr(msg(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Frame
      title={mode === "signin" ? "Sign in" : "Reset password"}
      sub="Team members only. Every action is logged."
    >
      <form
        onSubmit={submit}
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <label className="f">
          Work email
          <input
            className="in"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mode === "signin" && (
          <label className="f">
            Password
            <input
              className="in"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        {err && <div className="notice error">{err}</div>}
        {info && <div className="notice ok">{info}</div>}
        <button className="btn" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "signin"
              ? "Sign in"
              : "Send reset link"}
        </button>
        <button
          type="button"
          className="btn line"
          onClick={() => setMode(mode === "signin" ? "forgot" : "signin")}
        >
          {mode === "signin" ? "Forgot password?" : "Back to sign in"}
        </button>
      </form>
    </Frame>
  );
}

export function ResetPassword() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    if (pw.length < 10) {
      setErr("Use at least 10 characters.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) setErr(error.message);
    else {
      setDone(true);
      setTimeout(() => (location.href = "/"), 1200);
    }
  }
  return (
    <Frame title="Choose a new password">
      <form
        onSubmit={submit}
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <label className="f">
          New password
          <input
            className="in"
            type="password"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
        </label>
        {err && <div className="notice error">{err}</div>}
        {done && <div className="notice ok">Password updated.</div>}
        <button className="btn">Save password</button>
      </form>
    </Frame>
  );
}

export function MfaEnroll() {
  const { refresh, signOut } = useAuth();
  const [factor, setFactor] = useState<{
    id: string;
    uri: string;
    secret: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all ?? [])
        if (f.status === "unverified")
          await supabase.auth.mfa.unenroll({ factorId: f.id });
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Admin ${new Date().toISOString().slice(0, 10)}`,
      });
      if (error) setErr(error.message);
      else
        setFactor({
          id: data.id,
          uri: data.totp.uri,
          secret: data.totp.secret,
        });
    })();
  }, []);
  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!factor) return;
    setErr(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code,
    });
    if (error) setErr(error.message);
    else await refresh();
  }
  return (
    <Frame
      title="Set up two-step sign-in"
      sub="Scan this with Google Authenticator, 1Password or Authy, then enter the 6-digit code."
    >
      {factor ? (
        <div style={{ display: "grid", placeItems: "center", gap: 8 }}>
          <QRCodeSVG value={factor.uri} size={180} />
          <span className="mono mut">{factor.secret}</span>
        </div>
      ) : (
        <p className="mut">Preparing…</p>
      )}
      <form
        onSubmit={verify}
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <input
          className="in"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="123456"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
        {err && <div className="notice error">{err}</div>}
        <button className="btn" disabled={code.length !== 6}>
          Verify and continue
        </button>
        <button type="button" className="btn line" onClick={signOut}>
          Sign out
        </button>
      </form>
    </Frame>
  );
}

export function MfaVerify() {
  const { refresh, signOut } = useAuth();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function verify(e: FormEvent) {
    e.preventDefault();
    setErr(null);
    const { data } = await supabase.auth.mfa.listFactors();
    const f = data?.totp.find((x) => x.status === "verified");
    if (!f) {
      setErr("No authenticator found.");
      return;
    }
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: f.id,
      code,
    });
    if (error) setErr(error.message);
    else await refresh();
  }
  return (
    <Frame
      title="Enter your code"
      sub="Open your authenticator app for the 6-digit BLUFORCE code."
    >
      <form
        onSubmit={verify}
        style={{ display: "flex", flexDirection: "column", gap: 12 }}
      >
        <input
          className="in"
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
        {err && <div className="notice error">{err}</div>}
        <button className="btn" disabled={code.length !== 6}>
          Verify
        </button>
        <button type="button" className="btn line" onClick={signOut}>
          Use a different account
        </button>
      </form>
    </Frame>
  );
}

export function Forbidden() {
  const { signOut, session } = useAuth();
  return (
    <Frame
      title="No admin access"
      sub="This account isn’t on the BLUFORCE team. Ask an admin to invite you."
    >
      <div
        className="notice"
        style={{ background: "var(--fill-2)", fontWeight: 600 }}
      >
        Signed in as <b>{session?.user.email ?? session?.user.phone}</b>
        <br />
        <span className="mono">{session?.user.id}</span>
        <br />
        This ID must be in the admin_members table.
      </div>
      <button className="btn" onClick={signOut}>
        Sign out
      </button>
    </Frame>
  );
}

export function AuthError() {
  const { signOut, refresh, error, session } = useAuth();
  return (
    <Frame
      title="Couldn’t open the dashboard"
      sub={`Signed in as ${session?.user.email ?? ""}`}
    >
      <div className="notice error">{error}</div>
      <button className="btn" onClick={() => refresh()}>
        Try again
      </button>
      <button className="btn line" onClick={signOut}>
        Sign out
      </button>
    </Frame>
  );
}
