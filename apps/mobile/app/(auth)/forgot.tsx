import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import { supabase } from "@/lib/supabase";
import { authFlags } from "@/lib/deviceTrust";
import { passwordRules } from "@/lib/password";
import { Btn, ErrorNote, H, In, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** A3d · Forgot password (BF-Forgot): email a 6-digit code, then set a new password. */
export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const strong = passwordRules(pw).every(Boolean);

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
  async function reset() {
    setBusy(true);
    setErr(null);
    authFlags.recovery = true; // don't treat the recovery code as a normal sign-in
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: "recovery",
      });
      if (error) {
        setErr("That code didn’t work or has expired.");
        setCode("");
        return;
      }
      const { error: e2 } = await supabase.auth.updateUser({ password: pw });
      if (e2) {
        setErr(e2.message);
        return;
      }
      authFlags.recovery = false;
      await supabase.auth.signOut();
      router.replace("/log-in");
    } finally {
      authFlags.recovery = false;
      setBusy(false);
    }
  }

  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top fallback="/log-in" />
      <H s={36} lh={1.02}>
        {"Reset your\npassword."}
      </H>
      {!sent ? (
        <View style={{ gap: 20 }}>
          <T s={15} lh={1.55} mut>
            Enter your email and we'll send a 6-digit reset code.
          </T>
          <View style={{ gap: 8 }}>
            <Lbl>Email</Lbl>
            <In
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              accessibilityLabel="Email"
              placeholder="you@email.com"
            />
          </View>
          {err && <ErrorNote message={err} />}
          <Btn
            title="Send reset code"
            loading={busy}
            disabled={!/.+@.+\..+/.test(email.trim())}
            onPress={send}
          />
        </View>
      ) : (
        <View style={{ gap: 20 }}>
          <View
            style={{ backgroundColor: C.infoBg, borderRadius: 16, padding: 14 }}
          >
            <T s={14} lh={1.45} w={600} c={C.blue}>
              We sent a 6-digit code to {email}.
            </T>
          </View>
          <View style={{ gap: 8 }}>
            <Lbl>6-digit code</Lbl>
            <In
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
              keyboardType="number-pad"
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              maxLength={6}
              accessibilityLabel="6-digit code"
              placeholder="123456"
              style={{ letterSpacing: 6, fontSize: 20 }}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Lbl>New password</Lbl>
            <In
              value={pw}
              onChangeText={setPw}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              accessibilityLabel="New password"
            />
            <T s={12} lh={1.4} mut>
              8+ characters with upper and lowercase letters, a number and a
              special character.
            </T>
          </View>
          {err && <ErrorNote message={err} />}
          <Btn
            title="Reset password"
            loading={busy}
            disabled={code.length !== 6 || !strong}
            onPress={reset}
          />
        </View>
      )}
      <T s={12} lh={1.6} mut center style={{ marginTop: "auto" }}>
        Remembered it?{" "}
        <T s={12} w={800} c={C.blue} onPress={() => router.replace("/log-in")}>
          Back to log in
        </T>
      </T>
    </Screen>
  );
}
