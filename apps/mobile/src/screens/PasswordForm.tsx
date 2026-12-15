import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { errorMessage } from "@/lib/api";
import { PASSWORD_RULES, passwordRules } from "@/lib/password";
import { Btn, ErrorNote, H, In, Lbl, Screen, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** A5b · Create a password (BF-Password): live rules, confirm + match, show toggle. `header` is the top bar. */
export function PasswordForm({ header, onSubmit }: { header: ReactNode; onSubmit: (pw: string) => Promise<void> }) {
  const [pw, setPw] = useState("");
  const [cf, setCf] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const met = passwordRules(pw);
  const same = cf.length > 0 && cf === pw;
  const ok = met.every(Boolean) && same;

  async function next() {
    setBusy(true);
    setErr(null);
    try {
      await onSubmit(pw);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      {header}
      <H s={36} lh={1.02}>
        {"Create a\npassword."}
      </H>
      <T s={15} lh={1.55} mut>
        You'll use it to log in with your email or mobile number.
      </T>
      <View style={{ gap: 16 }}>
        <View style={{ gap: 8 }}>
          <Lbl>Password</Lbl>
          <In
            value={pw}
            onChangeText={setPw}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            accessibilityLabel="Password"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Lbl>Confirm password</Lbl>
          <In
            value={cf}
            onChangeText={setCf}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            accessibilityLabel="Confirm password"
            box={cf ? { borderColor: same ? C.ok : C.red } : undefined}
          />
          <T s={13} w={700} c={same ? C.ok : C.red} style={{ minHeight: 18 }}>
            {cf ? (same ? "Passwords match" : "Passwords don't match yet") : ""}
          </T>
        </View>
        <Tap
          role="checkbox"
          a11y="Show passwords"
          onPress={() => setShown(!shown)}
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
              borderColor: shown ? C.blue : C.line2,
              backgroundColor: shown ? C.blue : C.white,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {shown && <Icon name="check" size={14} color={C.white} width={3} />}
          </View>
          <T s={14} w={700}>
            Show passwords
          </T>
        </Tap>
      </View>
      <View
        style={{
          gap: 2,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 18,
          backgroundColor: C.chalk,
        }}
      >
        <Lbl style={{ marginBottom: 6 }}>Your password needs</Lbl>
        {PASSWORD_RULES.map((label, i) => (
          <View
            key={label}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 32,
            }}
          >
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 999,
                borderWidth: 2,
                borderColor: met[i] ? C.ok : "#B9BDAF",
                backgroundColor: met[i] ? C.ok : C.white,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="check" size={14} color={C.white} width={3} />
            </View>
            <T s={14} w={700} c={met[i] ? C.night : C.slate}>
              {label}
            </T>
          </View>
        ))}
      </View>
      {err && <ErrorNote message={err} />}
      <Btn
        title="Continue"
        style={{ marginTop: "auto" }}
        loading={busy}
        disabled={!ok}
        onPress={next}
      />
    </Screen>
  );
}
