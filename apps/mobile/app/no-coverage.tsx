import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
import { useAuth } from "@/providers/AuthProvider";
import { errorMessage } from "@/lib/api";
import { catalog } from "@/services";
import { Btn, ErrorNote, Field, H, In, Note, Screen, T } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** A6b · Outside service area (BF-NoCoverage) */
export default function NoCoverage() {
  const { lat, lng } = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const { profile, stage } = useAuth();
  const [email, setEmail] = useState(profile?.email ?? ""); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [err, setErr] = useState<string | null>(null);
  const at = lat && lng ? { lat: Number(lat), lng: Number(lng) } : null;
  async function notify() {
    setBusy(true); setErr(null);
    try { await catalog.joinWaitlist(email.trim(), at); setDone(true); if (stage === "ready") router.replace("/"); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <ThemeScope mode="customer">
      <Screen pad={[20, 20, 20]} gap={18}>
        <View style={{ alignItems: "center", gap: 14, paddingTop: 28, paddingHorizontal: 8, paddingBottom: 8 }}>
          <View style={{ width: 96, height: 96, borderRadius: 99, backgroundColor: C.badBg, alignItems: "center", justifyContent: "center" }}><Icon name="ban" size={44} color={C.red} /></View>
          <H s={30} lh={1.08} center>We’re not in your area yet</H>
          <T s={15} lh={1.55} c={C.slate} center style={{ maxWidth: 300 }}>BLUFORCE is growing city by city. Leave your email and we’ll tell you the day we arrive.</T>
        </View>
        <Field label="Email"><In value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@email.com" /></Field>
        {done && <Note tone="ok" icon="check">You’re on the list. We’ll email you when BLUFORCE arrives.</Note>}
        {err && <ErrorNote message={err} />}
        <View style={{ marginTop: "auto", gap: 10 }}>
          <Btn title="Notify me" loading={busy} disabled={!/^\S+@\S+\.\S+$/.test(email.trim()) || done} onPress={notify} />
          <Btn kind="line" title="Try another address" onPress={() => router.back()} />
        </View>
      </Screen>
    </ThemeScope>
  );
}
