import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { signupIntent } from "@/lib/intent";
import { Btn, ErrorNote, H, In, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { C } from "@/design/tokens";

export const toE164 = (v: string) => {
  const d = v.replace(/\D/g, "");
  if (d.startsWith("63")) return `+${d}`;
  if (d.startsWith("0")) return `+63${d.slice(1)}`;
  return `+63${d}`;
};
/** "9171234567" → "917 123 4567" while typing. */
const pretty = (v: string) => {
  const d = v.replace(/\D/g, "").replace(/^0/, "").slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join(" ");
};

type Mode = "mobile" | "email";

/** A3 · Register with a mobile number or an email (BF-SignIn). A 6-digit code verifies it (A4). */
export default function SignIn() {
  const { pro } = useLocalSearchParams<{ pro?: string }>();
  if (pro === "1") signupIntent.pro = true;
  const [mode, setMode] = useState<Mode>("mobile");
  const [n, setN] = useState("");
  const [em, setEm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const e164 = toE164(n);
  const okN = /^\+639\d{9}$/.test(e164);
  const okE = /.+@.+\..+/.test(em.trim());
  const ok = mode === "mobile" ? okN : okE;

  async function send() {
    setBusy(true);
    setErr(null);
    if (mode === "mobile") {
      const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
      setBusy(false);
      if (error) {
        setErr(
          /provider|sms|phone/i.test(error.message)
            ? "SMS isn’t set up yet. Use the Email tab for now."
            : error.message,
        );
        return;
      }
      router.push({ pathname: "/otp", params: { phone: e164 } });
    } else {
      // Email accounts skip the code for now: next they create a password.
      setBusy(false);
      router.push({ pathname: "/create-account", params: { email: em.trim() } });
    }
  }

  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top fallback="/onboarding-intro" />
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          gap: 4,
          padding: 4,
          borderRadius: 999,
          backgroundColor: C.line,
        }}
      >
        {(
          [
            ["mobile", "Mobile number"],
            ["email", "Email"],
          ] as const
        ).map(([k, label]) => (
          <Tap
            key={k}
            role="tab"
            a11y={label}
            onPress={() => {
              setMode(k);
              setErr(null);
            }}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: mode === k ? C.night : "transparent",
            }}
          >
            <T s={14} w={800} c={mode === k ? C.white : C.night}>
              {label}
            </T>
          </Tap>
        ))}
      </View>
      <H s={36} lh={1.02}>
        {mode === "mobile" ? "What's your\nmobile number?" : "What's your\nemail?"}
      </H>
      <T s={15} lh={1.55} mut>
        {mode === "mobile"
          ? "We'll send a 6-digit code to verify it. Then a quick profile and a password."
          : "Next you'll create a password, then a quick profile."}
      </T>
      {mode === "mobile" ? (
        <View style={{ gap: 8 }}>
          <Lbl>Mobile number</Lbl>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View
              style={{
                width: 96,
                minHeight: 56,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: C.line2,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 16,
              }}
            >
              <T s={15} w={600}>
                PH +63
              </T>
            </View>
            <View style={{ flex: 1 }}>
              <In
                value={n}
                onChangeText={(v) => setN(pretty(v))}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                accessibilityLabel="Mobile number"
                placeholder="917 123 4567"
                style={{ fontSize: 18, letterSpacing: 0.72 }}
              />
            </View>
          </View>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Lbl>Email</Lbl>
          <In
            value={em}
            onChangeText={setEm}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            accessibilityLabel="Email"
            placeholder="you@email.com"
          />
        </View>
      )}
      <Btn title={mode === "mobile" ? "Send code" : "Continue"} disabled={!ok} loading={busy} onPress={send} />
      {err && <ErrorNote message={err} />}
      <Tap
        role="link"
        a11y="Already have an account? Log in"
        onPress={() => router.push("/log-in")}
        style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
      >
        <T s={14} w={800} c={C.blue}>
          Already have an account? Log in
        </T>
      </Tap>
      <T s={12} lh={1.6} mut center style={{ marginTop: "auto" }}>
        By continuing you agree to the{" "}
        <T
          s={12}
          w={800}
          c={C.blue}
          onPress={() => router.push({ pathname: "/legal", params: { tab: "0" } })}
        >
          Terms
        </T>{" "}
        and{" "}
        <T
          s={12}
          w={800}
          c={C.blue}
          onPress={() => router.push({ pathname: "/legal", params: { tab: "1" } })}
        >
          Privacy Policy
        </T>
        .
      </T>
    </Screen>
  );
}
