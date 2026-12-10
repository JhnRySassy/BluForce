import { useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import { Btn, ErrorNote, H, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C, F } from "@/design/tokens";

const pretty = (p: string) =>
  p.replace(/^\+63(\d{3})(\d{3})(\d{4})$/, "+63 $1 $2 $3");

/** A4 · OTP (BF-OTP) */
export default function Otp() {
  const { phone = "" } = useLocalSearchParams<{ phone: string }>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [left, setLeft] = useState(30);
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  useEffect(() => {
    if (code.length === 6) void verify();
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  async function verify() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token: code,
      type: "sms",
    });
    setBusy(false);
    if (error) {
      setErr("That code didn’t work. Check the latest text or resend.");
      setCode("");
    }
  }
  async function resend() {
    setErr(null);
    const { error } = await supabase.auth.signInWithOtp({ phone });
    if (error) setErr(error.message);
    else setLeft(30);
  }
  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top fallback="/sign-in" />
      <H s={36} lh={1.02}>
        Enter the code
      </H>
      <T s={15} lh={1.55} mut>
        Sent to {pretty(phone)}.{" "}
        <T s={15} w={800} c={C.blue} onPress={() => router.back()}>
          Change
        </T>
      </T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: 6 }, (_, i) => {
          const cur = i === code.length;
          return (
            <View
              key={i}
              style={{
                flex: 1,
                height: 62,
                borderRadius: 16,
                borderWidth: 2,
                borderColor: cur ? C.blue : code[i] ? C.night : C.line2,
                alignItems: "center",
                justifyContent: "center",
                ...(cur
                  ? {
                      shadowColor: C.focus,
                      shadowOpacity: 1,
                      shadowRadius: 0,
                      shadowOffset: { width: 0, height: 0 },
                    }
                  : {}),
              }}
            >
              {cur && (
                <View
                  style={{
                    position: "absolute",
                    left: -6,
                    right: -6,
                    top: -6,
                    bottom: -6,
                    borderRadius: 20,
                    borderWidth: 4,
                    borderColor: C.focus,
                  }}
                />
              )}
              <T s={26} style={{ fontFamily: F.d800 }}>
                {code[i] ?? ""}
              </T>
            </View>
          );
        })}
        <TextInput
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          autoFocus
          maxLength={6}
          accessibilityLabel="6-digit code"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            opacity: 0.02,
            color: "transparent",
          }}
        />
      </View>
      {left > 0 ? (
        <T s={14} mut>
          Didn't get it? Resend in{" "}
          <T s={14} w={700}>
            0:{String(left).padStart(2, "0")}
          </T>
        </T>
      ) : (
        <T s={14} mut>
          Didn't get it?{" "}
          <T s={14} w={800} c={C.blue} onPress={resend}>
            Resend code
          </T>
        </T>
      )}
      {err && <ErrorNote message={err} />}
      <Btn
        title="Verify"
        disabled={code.length !== 6}
        loading={busy}
        onPress={verify}
      />
      <View
        style={{
          marginTop: "auto",
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 18,
          backgroundColor: C.chalk,
          flexDirection: "row",
          gap: 10,
        }}
      >
        <Icon name="shield" size={20} color={C.mute} />
        <T s={13} lh={1.5} c={C.mute} flex>
          Never share this code. BLUFORCE staff will never ask for it.
        </T>
      </View>
    </Screen>
  );
}
