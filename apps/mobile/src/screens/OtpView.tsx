import { useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import { Btn, ErrorNote, H, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C, F } from "@/design/tokens";

export const RESEND_SECONDS = 60;

/** Turns a Supabase verify error into plain words: wrong code vs expired code. */
export function otpErrorMessage(e: { code?: string; message?: string }) {
  if (e.code === "otp_expired" || /expired/i.test(e.message ?? ""))
    return "That code has expired. Tap Resend code to get a new one.";
  return "That code didn’t work. Check the latest message or resend.";
}

/**
 * A4 · OTP (BF-OTP). Shared by sign-up (new number / email) and by "new device" log-in.
 * `dest` is already masked, e.g. "+63 917 ••• 4567" or "ju•••@gmail.com".
 */
export function OtpView({
  dest,
  onBack,
  onVerify,
  onResend,
  remember = true,
  changeLabel = "Change",
}: {
  dest: string;
  onBack: () => void;
  onVerify: (code: string, remember: boolean) => Promise<string | null>;
  onResend: () => Promise<string | null>;
  remember?: boolean;
  changeLabel?: string;
}) {
  const [code, setCode] = useState("");
  const [keep, setKeep] = useState(remember);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [left, setLeft] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  useEffect(() => {
    if (code.length === 6) void verify();
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  async function verify() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    const problem = await onVerify(code, keep);
    setBusy(false);
    if (problem) {
      setErr(problem);
      setCode("");
    }
  }
  async function resend() {
    setErr(null);
    const problem = await onResend();
    if (problem) setErr(problem);
    else setLeft(RESEND_SECONDS);
  }
  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top onBack={onBack} />
      <H s={36} lh={1.02}>
        Enter the code
      </H>
      <T s={15} lh={1.55} mut>
        Sent to{" "}
        <T s={15} w={700} c={C.night}>
          {dest}
        </T>
        .{" "}
        <T s={15} w={800} c={C.blue} onPress={onBack}>
          {changeLabel}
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
          <T s={14} w={700} c={C.night}>
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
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
      <Tap
        role="checkbox"
        a11y="Remember this device"
        onPress={() => setKeep(!keep)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          minHeight: 44,
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 6,
            borderWidth: 2,
            borderColor: keep ? C.blue : C.line2,
            backgroundColor: keep ? C.blue : C.white,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {keep && <Icon name="check" size={14} color={C.white} width={3} />}
        </View>
        <T s={14} w={700}>
          Remember this device
        </T>
      </Tap>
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
