import { useState } from "react";
import { Platform, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { signInWithProvider } from "@/lib/oauth";
import { signupIntent } from "@/lib/intent";
import { Button, ErrorBox, Header, Input, Row, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

export const toE164 = (v: string) => { const d = v.replace(/\D/g, ""); if (d.startsWith("63")) return `+${d}`; if (d.startsWith("0")) return `+63${d.slice(1)}`; return `+63${d}`; };

/** A3 · Sign in with mobile number (design: BF-SignIn). Email is offered as a fallback. */
export default function SignIn() {
  const { pro } = useLocalSearchParams<{ pro?: string }>();
  if (pro === "1") signupIntent.pro = true;
  const [n, setN] = useState(""); const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null);
  const e164 = toE164(n); const ok = /^\+639\d{9}$/.test(e164);
  async function send() {
    setBusy("phone"); setErr(null);
    const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
    setBusy(null);
    if (error) { setErr(/provider|sms|phone/i.test(error.message) ? "SMS sign-in isn’t set up yet. Use email for now (an SMS provider must be connected in Supabase)." : error.message); return; }
    router.push({ pathname: "/otp", params: { phone: e164 } });
  }
  async function oauth(p: "google" | "apple") {
    setBusy(p); setErr(null);
    try { await signInWithProvider(p); } catch (e) { setErr(/not enabled|Unsupported provider/i.test(String((e as Error).message)) ? `${p === "google" ? "Google" : "Apple"} sign-in isn’t enabled yet in Supabase.` : (e as Error).message); }
    finally { setBusy(null); }
  }
  return (
    <Screen bg={palette.white} style={{ paddingTop: space(5), gap: space(5) }}>
      <Header onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 37, letterSpacing: -1 }}>What’s your{"\n"}mobile number?</Text>
      <Text muted style={{ fontSize: 15 }}>We’ll text a 6-digit code. No passwords to remember.</Text>
      <View style={{ gap: space(2) }}>
        <Text variant="label">Mobile number</Text>
        <Row gap={2.5}>
          <View style={{ width: 96, minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: "#D5D8CC", justifyContent: "center", paddingHorizontal: space(4) }}><Text variant="bodyBold">🇵🇭 +63</Text></View>
          <View style={{ flex: 1 }}><Input value={n} onChangeText={setN} keyboardType="phone-pad" autoComplete="tel" placeholder="917 123 4567" accessibilityLabel="Mobile number" style={{ fontSize: 18, letterSpacing: 0.7, borderRadius: 14 }} /></View>
        </Row>
      </View>
      <Button title="Send code" disabled={!ok} loading={busy === "phone"} onPress={send} />
      {err && <ErrorBox message={err} />}
      <Row gap={3}><View style={{ flex: 1, height: 1, backgroundColor: palette.line }} /><Text variant="small" style={{ color: "#8A90A0", fontSize: 12 }}>OR</Text><View style={{ flex: 1, height: 1, backgroundColor: palette.line }} /></Row>
      <Button kind="outline" title="Continue with Google" loading={busy === "google"} onPress={() => oauth("google")} icon={<Ionicons name="logo-google" size={18} color={palette.navy} />} />
      {Platform.OS !== "android" && <Button kind="outline" title="Continue with Apple" loading={busy === "apple"} onPress={() => oauth("apple")} icon={<Ionicons name="logo-apple" size={20} color={palette.navy} />} />}
      <Button kind="ghost" title="Use email instead" onPress={() => router.push("/email")} />
      <Text variant="small" muted style={{ textAlign: "center", fontSize: 12, marginTop: space(4) }}>By continuing you agree to the Terms and Privacy Policy.</Text>
    </Screen>
  );
}
