import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { supabase } from "@/lib/supabase";
import {
  Button,
  CodeInput,
  ErrorBox,
  Header,
  Input,
  Notice,
  Screen,
  Text,
} from "@/components/ui";

/** A2c · Password recovery: email a code (or link), verify, then set a new password. */
export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function send() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL("/auth/callback", {
        queryParams: { next: "reset" },
      }),
    });
    setBusy(false);
    if (error) setErr(error.message);
    else setSent(true);
  }
  async function verify() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code,
      type: "recovery",
    });
    setBusy(false);
    if (error) {
      setErr("That code didn’t work.");
      setCode("");
      return;
    }
    router.replace("/reset-password");
  }
  return (
    <Screen>
      <Header onBack={router.back} />
      <Text variant="title">Reset your password</Text>
      {!sent ? (
        <>
          <Input
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          {err && <ErrorBox message={err} />}
          <Button
            title="Send reset code"
            loading={busy}
            disabled={!email.includes("@")}
            onPress={send}
          />
        </>
      ) : (
        <>
          <Notice>
            If {email} has an account, we sent a 6-digit code and a reset link.
          </Notice>
          <CodeInput value={code} onChange={setCode} />
          {err && <ErrorBox message={err} />}
          <Button
            title="Continue"
            loading={busy}
            disabled={code.length !== 6}
            onPress={verify}
          />
        </>
      )}
    </Screen>
  );
}
