import { useState } from "react";
import { Platform, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { signInWithProvider } from "@/lib/oauth";
import { signupIntent } from "@/lib/intent";
import { Btn, ErrorNote, H, In, Lbl, Screen, T, Top } from "@/design/kit";
import { C, F } from "@/design/tokens";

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

/** A3 · Sign in (passwordless) — BF-SignIn */
export default function SignIn() {
  const { pro } = useLocalSearchParams<{ pro?: string }>();
  if (pro === "1") signupIntent.pro = true;
  const [n, setN] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const e164 = toE164(n);
  const ok = /^\+639\d{9}$/.test(e164);
  async function send() {
    setBusy("phone");
    setErr(null);
    const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
    setBusy(null);
    if (error) {
      setErr(
        /provider|sms|phone/i.test(error.message)
          ? "SMS sign-in isn’t set up yet. Use email for now."
          : error.message,
      );
      return;
    }
    router.push({ pathname: "/otp", params: { phone: e164 } });
  }
  async function oauth(p: "google" | "apple") {
    setBusy(p);
    setErr(null);
    try {
      await signInWithProvider(p);
    } catch (e) {
      setErr(
        /not enabled|Unsupported provider/i.test(String((e as Error).message))
          ? `${p === "google" ? "Google" : "Apple"} sign-in isn’t enabled yet.`
          : (e as Error).message,
      );
    } finally {
      setBusy(null);
    }
  }
  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top fallback="/" />
      <H s={36} lh={1.02}>
        {"What's your\nmobile number?"}
      </H>
      <T s={15} lh={1.55} mut>
        We'll text a 6-digit code. No passwords to remember.
      </T>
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
              🇵🇭 +63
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
      <Btn
        title="Send code"
        disabled={!ok}
        loading={busy === "phone"}
        onPress={send}
      />
      {err && <ErrorNote message={err} />}
      {err && (
        <Btn
          kind="line"
          title="Use email instead"
          onPress={() => router.push("/email")}
        />
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
        <T s={12} w={700} c={C.faint}>
          OR
        </T>
        <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
      </View>
      <Btn
        kind="line"
        title="Continue with Google"
        loading={busy === "google"}
        onPress={() => oauth("google")}
        icon={
          <T s={18} w={800} style={{ fontFamily: F.r800 }}>
            G
          </T>
        }
      />
      {Platform.OS !== "android" && (
        <Btn
          kind="line"
          title="Continue with Apple"
          loading={busy === "apple"}
          onPress={() => oauth("apple")}
          icon={<Ionicons name="logo-apple" size={19} color={C.night} />}
        />
      )}
      <T s={12} lh={1.6} mut center style={{ marginTop: "auto" }}>
        By continuing you agree to the{" "}
        <T
          s={12}
          c={C.blue}
          onPress={() =>
            router.push({ pathname: "/legal", params: { tab: "0" } })
          }
        >
          Terms
        </T>{" "}
        and{" "}
        <T
          s={12}
          c={C.blue}
          onPress={() =>
            router.push({ pathname: "/legal", params: { tab: "1" } })
          }
        >
          Privacy Policy
        </T>
        .
      </T>
    </Screen>
  );
}
