import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { errorMessage } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useOnboarding } from "@/providers/OnboardingContext";
import { Button, ErrorBox, Header, Input, Row, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

/** A4 · Profile setup (design: BF-Setup) */
export default function Setup() {
  const { session } = useAuth(); const { draft, set, finish } = useOnboarding();
  const hasEmail = !!session?.user.email;
  const [email, setEmail] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const initials = draft.fullName.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  const step = draft.customer ? "2 / 3" : "1 / 1";
  async function next() {
    setErr(null);
    if (!hasEmail && email.trim()) {
      // Best effort: Supabase sends a confirmation link to the new address.
      const { error } = await supabase.auth.updateUser({ email: email.trim() });
      if (error) { setErr(error.message); return; }
    }
    if (draft.customer) { router.push("/onboarding/location"); return; }
    setBusy(true);
    try { await finish(); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen bg={palette.white} style={{ paddingTop: space(5), gap: space(5) }} footer={<Button title="Continue" loading={busy} disabled={draft.fullName.trim().length < 2} onPress={next} />}>
      <Row justify="space-between">
        <Header onBack={router.back} />
        <Text variant="label">{step}</Text>
      </Row>
      <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 37, letterSpacing: -1 }}>Nice to meet you.</Text>
      <Row gap={4}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: palette.blueSoft, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: fonts.display, fontSize: 28, color: palette.blue }}>{initials}</Text></View>
        <Text muted style={{ flex: 1 }}>Pros will see your name{"\n"}so they know who to look for.</Text>
      </Row>
      <Input label="Full name" value={draft.fullName} onChangeText={(v) => set({ fullName: v })} autoComplete="name" textContentType="name" placeholder="Juan Dela Cruz" />
      {!hasEmail && <Input label="Email (for receipts) · optional" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="juan.dc@gmail.com" />}
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
