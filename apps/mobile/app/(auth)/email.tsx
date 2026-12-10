import { useState } from "react";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { Button, ErrorBox, Header, Input, Screen, Text } from "@/components/ui";

/** Email + password sign-in (fallback when SMS isn’t available). */
export default function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (error?.code === "email_not_confirmed") {
      router.push({
        pathname: "/verify-email",
        params: { email: email.trim() },
      });
      return;
    }
    if (error)
      setErr(
        error.code === "invalid_credentials"
          ? "Wrong email or password."
          : error.message,
      );
  }
  return (
    <Screen bg="#FFFFFF">
      <Header onBack={router.back} />
      <Text variant="title">Sign in with email</Text>
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
      />
      <Input
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={submit}
      />
      {err && <ErrorBox message={err} />}
      <Button
        title="Sign in"
        loading={busy}
        disabled={!email || !password}
        onPress={submit}
      />
      <Button
        kind="ghost"
        title="Forgot password?"
        onPress={() => router.push({ pathname: "/forgot", params: { email } })}
      />
      <Button
        kind="ghost"
        title="New here? Create an account"
        onPress={() => router.push("/sign-up")}
      />
    </Screen>
  );
}
