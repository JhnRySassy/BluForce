import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { deviceTrust } from "@/lib/deviceTrust";
import { Btn, ErrorNote, H, In, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { C } from "@/design/tokens";
import { toE164 } from "./sign-in";

/** A3c · Log in with email or mobile number + password (BF-SignUp). A new device gets a code next (A4). */
export default function LogIn() {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ok = id.trim().length > 3 && pw.length > 0;

  async function submit() {
    setBusy(true);
    setErr(null);
    const v = id.trim();
    // Email log-ins skip the new-device code for now (SMS isn't set up yet); phone log-ins still need it.
    if (v.includes("@")) deviceTrust.begin(true);
    const { error } = await supabase.auth.signInWithPassword(
      v.includes("@")
        ? { email: v, password: pw }
        : { phone: toE164(v), password: pw },
    );
    setBusy(false);
    if (error) deviceTrust.cancel();
    if (error)
      setErr(
        error.code === "invalid_credentials"
          ? "Wrong email, number or password."
          : error.message,
      );
  }

  return (
    <Screen bg={C.white} pad={[20, 24, 32]}>
      <Top fallback="/" />
      <H s={36} lh={1.02}>
        {"Welcome\nback."}
      </H>
      <T s={15} lh={1.55} mut>
        Log in with your email or mobile number.
      </T>
      <View style={{ gap: 20 }}>
        <View style={{ gap: 8 }}>
          <Lbl>Email or mobile number</Lbl>
          <In
            value={id}
            onChangeText={setId}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            accessibilityLabel="Email or mobile number"
            placeholder="you@email.com or 917 123 4567"
          />
        </View>
        <View style={{ gap: 8 }}>
          <Lbl>Password</Lbl>
          <In
            value={pw}
            onChangeText={setPw}
            secureTextEntry={!shown}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            accessibilityLabel="Password"
            onSubmitEditing={() => ok && submit()}
            right={
              <Tap
                role="switch"
                a11y={shown ? "Hide password" : "Show password"}
                onPress={() => setShown(!shown)}
                style={{ minHeight: 44, justifyContent: "center", paddingLeft: 4 }}
              >
                <T s={14} w={800} c={C.blue}>
                  {shown ? "Hide" : "Show"}
                </T>
              </Tap>
            }
          />
        </View>
        <Btn title="Log in" disabled={!ok} loading={busy} onPress={submit} />
        {err && <ErrorNote message={err} />}
        <T s={12} lh={1.5} mut center>
          If this is a new device, we'll send a 6-digit code to confirm it's
          you.
        </T>
        <View>
          <Tap
            role="link"
            a11y="Forgot password?"
            onPress={() =>
              router.push({
                pathname: "/forgot",
                params: id.includes("@") ? { email: id.trim() } : {},
              })
            }
            style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
          >
            <T s={14} w={800} c={C.blue}>
              Forgot password?
            </T>
          </Tap>
          <Tap
            role="link"
            a11y="New here? Create an account"
            onPress={() => router.push("/sign-in")}
            style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}
          >
            <T s={14} w={800} c={C.blue}>
              New here? Create an account
            </T>
          </Tap>
        </View>
      </View>
    </Screen>
  );
}
