import { useState } from "react";
import { View } from "react-native";
import { useAuth } from "@/providers/AuthProvider";
import { env } from "@/lib/env";
import { Button, ErrorBox, Notice, Screen, Text } from "@/components/ui";
import { LogoMark } from "@/components/Logo";
import { space } from "@/theme";

/** Signed in with Supabase, but the BLUFORCE API couldn’t load the account. Shows why instead of failing silently. */
export default function AuthError() {
  const { error, reloadProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const network = /reach BLUFORCE|slow/i.test(error ?? "");
  return (
    <Screen>
      <View style={{ marginTop: space(10), gap: space(4) }}>
        <LogoMark size={56} />
        <Text variant="title">You’re signed in, but we couldn’t load your account</Text>
        <ErrorBox message={error ?? "Unknown error"} />
        {network && <Notice tone="warn">{`The app is trying to reach the API at ${env.apiUrl}. Check that \`npm run dev:api\` is running and that this address works from this device (on a phone, use your computer’s IP, not localhost).`}</Notice>}
        <Button title="Try again" loading={busy} onPress={async () => { setBusy(true); await reloadProfile(); setBusy(false); }} />
        <Button kind="outline" title="Sign out" onPress={signOut} />
      </View>
    </Screen>
  );
}
