import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import {
  Button,
  CodeInput,
  ErrorBox,
  Header,
  Notice,
  Screen,
  Text,
} from "@/components/ui";

/** A3b · Verify email — enter the 6-digit code, or tap the link in the email. */
export default function VerifyEmail() {
  const { email = "" } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(30);
  useEffect(() => {
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (code.length === 6) void verify();
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  async function verify() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });
    setBusy(false);
    if (error) {
      setErr("That code didn’t work. Check the latest email or resend.");
      setCode("");
    }
  }
  async function resend() {
    setErr(null);
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) setErr(error.message);
    else setCooldown(60);
  }
  return (
    <Screen>
      <Header onBack={router.back} />
      <Text variant="title">Check your email</Text>
      <Text muted>We sent a 6-digit code to {email}.</Text>
      <CodeInput value={code} onChange={setCode} />
      {err && <ErrorBox message={err} />}
      <Button
        title="Verify"
        loading={busy}
        disabled={code.length !== 6}
        onPress={verify}
      />
      <Button
        kind="ghost"
        title={cooldown ? `Resend code in ${cooldown}s` : "Resend code"}
        disabled={cooldown > 0}
        onPress={resend}
      />
      <Notice>Tapping the link in the email on this phone also works.</Notice>
    </Screen>
  );
}
