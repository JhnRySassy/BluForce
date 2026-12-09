import { useEffect, useState } from "react";
import { View, TextInput } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { Button, ErrorBox, Header, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

const pretty = (p: string) => p.replace(/^\+63(\d{3})(\d{3})(\d{4})$/, "+63 $1 $2 $3");

/** A3b · Enter the code (design: BF-OTP) */
export default function Otp() {
  const { phone = "" } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [left, setLeft] = useState(30);
  useEffect(() => { if (!left) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);
  useEffect(() => { if (code.length === 6) void verify(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  async function verify() {
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
    setBusy(false);
    if (error) { setErr("That code didn’t work. Check the latest text or resend."); setCode(""); }
  }
  async function resend() {
    setErr(null);
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) setErr(error.message); else setLeft(30);
  }
  return (
    <Screen bg={palette.white} style={{ paddingTop: space(5), gap: space(5) }}>
      <Header onBack={router.back} />
      <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 37, letterSpacing: -1 }}>Enter the code</Text>
      <Text muted style={{ fontSize: 15 }}>Sent to {pretty(phone)}. <Text onPress={() => router.back()} style={{ color: palette.blue, fontFamily: fonts.bodyXBold }}>Change</Text></Text>
      <View style={{ flexDirection: "row", gap: space(2) }}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 62, borderRadius: 16, borderWidth: 2, borderColor: i === code.length ? palette.blue : code[i] ? palette.navy : "#D5D8CC", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 26 }}>{code[i] ?? ""}</Text>
          </View>
        ))}
        <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="sms-otp" autoFocus maxLength={6} accessibilityLabel="6-digit code"
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: 0.02, color: "transparent" }} />
      </View>
      {left > 0 ? <Text muted>Didn’t get it? Resend in <Text variant="bodyBold">0:{String(left).padStart(2, "0")}</Text></Text>
        : <Text onPress={resend} style={{ color: palette.blue, fontFamily: fonts.bodyXBold }}>Resend code</Text>}
      {err && <ErrorBox message={err} />}
      <Button title="Verify" disabled={code.length !== 6} loading={busy} onPress={verify} />
      <View style={{ marginTop: space(6), padding: space(3.5), borderRadius: 18, backgroundColor: palette.cream, flexDirection: "row", gap: space(2.5) }}>
        <Ionicons name="shield-checkmark-outline" size={18} color="#3D4559" />
        <Text variant="small" style={{ flex: 1, color: "#3D4559" }}>Never share this code. BLUFORCE staff will never ask for it.</Text>
      </View>
    </Screen>
  );
}
