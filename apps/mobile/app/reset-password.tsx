import { useState } from "react";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Button, ErrorBox, Input, Screen, Text } from "@/components/ui";

/** Set a new password after a recovery code or link. */
export default function ResetPassword() {
  const { reloadProfile } = useAuth();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const weak = pw.length < 10 || !/\d/.test(pw) || !/[A-Za-z]/.test(pw);
  async function save() {
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    await supabase.auth.signOut({ scope: "others" });
    await reloadProfile();
    router.replace("/");
  }
  return (
    <Screen>
      <Text variant="title">Choose a new password</Text>
      <Input label="New password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" error={pw && weak ? "Use 10+ characters with letters and numbers." : null} />
      <Input label="Confirm password" value={pw2} onChangeText={setPw2} secureTextEntry error={pw2 && pw2 !== pw ? "Passwords don’t match." : null} />
      {err && <ErrorBox message={err} />}
      <Button title="Save password" loading={busy} disabled={weak || pw !== pw2} onPress={save} />
      <Text variant="small" muted>Other devices will be signed out.</Text>
    </Screen>
  );
}
