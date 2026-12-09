import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Button, CodeInput, ErrorBox, Screen, Text } from "@/components/ui";

/** Second step for accounts with an authenticator app (TOTP) enabled. */
export default function MfaChallenge() {
  const { reloadProfile, signOut } = useAuth();
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (code.length === 6) void verify(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  async function verify() {
    setBusy(true); setErr(null);
    const { data } = await supabase.auth.mfa.listFactors();
    const factor = data?.totp.find((f) => f.status === "verified");
    if (!factor) { setBusy(false); setErr("No authenticator found on this account."); return; }
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    setBusy(false);
    if (error) { setErr("Wrong code. Use the newest code in your authenticator app."); setCode(""); return; }
    await reloadProfile();
  }
  return (
    <Screen>
      <Text variant="title">Two-step sign-in</Text>
      <Text muted>Enter the 6-digit code from your authenticator app.</Text>
      <CodeInput value={code} onChange={setCode} />
      {err && <ErrorBox message={err} />}
      <Button title="Verify" loading={busy} disabled={code.length !== 6} onPress={verify} />
      <Button kind="ghost" title="Sign out" onPress={signOut} />
    </Screen>
  );
}
