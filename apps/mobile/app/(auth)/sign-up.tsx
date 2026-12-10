import { useState } from "react";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import { supabase } from "@/lib/supabase";
import { Button, ErrorBox, Header, Input, Screen, Text } from "@/components/ui";

/** A3 · Create account (email verification follows) */
export default function SignUp() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const weak =
    password.length > 0 &&
    (password.length < 10 ||
      !/\d/.test(password) ||
      !/[A-Za-z]/.test(password));
  async function submit() {
    setBusy(true);
    setErr(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: Linking.createURL("/auth/callback"),
      },
    });
    setBusy(false);
    if (error) {
      setErr(error.message);
      return;
    }
    if (!data.session)
      router.replace({
        pathname: "/verify-email",
        params: { email: email.trim() },
      });
  }
  return (
    <Screen>
      <Header onBack={router.back} />
      <Text variant="title">Create your account</Text>
      <Input
        label="Full name"
        value={name}
        onChangeText={setName}
        autoComplete="name"
        textContentType="name"
      />
      <Input
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <Input
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={weak ? "Use 10+ characters with letters and numbers." : null}
      />
      {err && <ErrorBox message={err} />}
      <Button
        title="Create account"
        loading={busy}
        disabled={name.trim().length < 2 || !email || weak || !password}
        onPress={submit}
      />
      <Text variant="small" muted style={{ textAlign: "center" }}>
        By continuing you agree to the BLUFORCE Terms and Privacy Policy.
      </Text>
    </Screen>
  );
}
