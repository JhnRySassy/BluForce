import { useEffect, useState } from "react";
import { Alert, Linking } from "react-native";
import { router } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { api, errorMessage } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Button, Card, CodeInput, Divider, ErrorBox, Header, Input, ListItem, Notice, Pill, Screen, Section, Text } from "@/components/ui";

const toE164 = (v: string) => { const d = v.replace(/\D/g, ""); return d.startsWith("63") ? `+${d}` : d.startsWith("0") ? `+63${d.slice(1)}` : `+63${d}`; };

/** Account & security: phone verification, two-step sign-in (TOTP), password, sessions, deletion. */
export default function Security() {
  const { profile, reloadProfile, signOut, session } = useAuth();
  const [err, setErr] = useState<string | null>(null);
  return (
    <Screen>
      <Header title="Account & security" onBack={router.back} />
      {err && <ErrorBox message={err} />}
      <PhoneSection current={profile?.phone ?? session?.user.phone ?? null} onDone={reloadProfile} onError={setErr} />
      <MfaSection onError={setErr} />
      <PasswordSection hasEmail={!!session?.user.email} onError={setErr} />
      <Section title="Sessions">
        <Card>
          <ListItem title="Sign out of all devices" subtitle="Use this if you lost a phone." onPress={() => Alert.alert("Sign out everywhere?", "You’ll need to sign in again on every device.", [{ text: "Cancel", style: "cancel" }, { text: "Sign out", style: "destructive", onPress: async () => { try { await api.post("/me/sign-out-everywhere"); await signOut(); } catch (e) { setErr(errorMessage(e)); } } }])} />
        </Card>
      </Section>
      <Section title="Delete account">
        <Card>
          <Text muted>We remove your personal details after 30 days. Booking and payment records are kept as the law requires.</Text>
          <Button kind="danger" title="Delete my account" onPress={() => Alert.alert("Delete your account?", "This can’t be undone after 30 days.", [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: async () => { try { await api.delete("/me"); await signOut(); } catch (e) { setErr(errorMessage(e)); } } }])} />
        </Card>
      </Section>
    </Screen>
  );
}

function PhoneSection({ current, onDone, onError }: { current: string | null; onDone: () => Promise<unknown>; onError: (e: string | null) => void }) {
  const [phone, setPhone] = useState(""); const [sent, setSent] = useState(false); const [code, setCode] = useState(""); const [busy, setBusy] = useState(false);
  const e164 = toE164(phone);
  async function send() {
    setBusy(true); onError(null);
    const { error } = await supabase.auth.updateUser({ phone: e164 });
    setBusy(false); if (error) onError(error.message); else setSent(true);
  }
  async function verify() {
    setBusy(true); onError(null);
    const { error } = await supabase.auth.verifyOtp({ phone: e164, token: code, type: "phone_change" });
    if (!error) { await api.patch("/me", { phone: e164 }).catch(() => undefined); await onDone(); setSent(false); setPhone(""); setCode(""); }
    setBusy(false); if (error) onError("That code didn’t work.");
  }
  return (
    <Section title="Mobile number">
      <Card>
        {current ? <ListItem title={current} right={<Pill tone="ok" label="Verified" />} /> : <Text muted>Add a number so pros can reach you and you can sign in by SMS.</Text>}
        {!sent ? (
          <>
            <Input placeholder={current ? "New number" : "0917 123 4567"} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <Button kind="outline" title="Send code" loading={busy} disabled={!/^\+639\d{9}$/.test(e164)} onPress={send} />
          </>
        ) : (
          <>
            <Text muted>Enter the code sent to {e164}.</Text>
            <CodeInput value={code} onChange={setCode} />
            <Button title="Verify number" loading={busy} disabled={code.length !== 6} onPress={verify} />
          </>
        )}
      </Card>
    </Section>
  );
}

function MfaSection({ onError }: { onError: (e: string | null) => void }) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [enroll, setEnroll] = useState<{ id: string; uri: string; secret: string } | null>(null);
  const [code, setCode] = useState(""); const [busy, setBusy] = useState(false);
  const load = async () => { const { data } = await supabase.auth.mfa.listFactors(); setFactorId(data?.totp.find((f) => f.status === "verified")?.id ?? null); };
  useEffect(() => { void load(); }, []);
  async function start() {
    onError(null);
    const { data: list } = await supabase.auth.mfa.listFactors();
    for (const f of list?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "BLUFORCE app" });
    if (error) onError(error.message); else setEnroll({ id: data.id, uri: data.totp.uri, secret: data.totp.secret });
  }
  async function confirm() {
    if (!enroll) return; setBusy(true); onError(null);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: enroll.id, code });
    setBusy(false);
    if (error) { onError("Wrong code. Try the newest one."); setCode(""); return; }
    setEnroll(null); setCode(""); await load();
  }
  async function disable() {
    if (!factorId) return;
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    if (error) onError(error.message); else await load();
  }
  return (
    <Section title="Two-step sign-in">
      <Card>
        {factorId ? (
          <><ListItem title="Authenticator app" subtitle="A code is required each time you sign in." right={<Pill tone="ok" label="On" />} /><Divider /><Button kind="outline" title="Turn off" onPress={() => Alert.alert("Turn off two-step sign-in?", "Your account will be protected by your password only.", [{ text: "Cancel", style: "cancel" }, { text: "Turn off", style: "destructive", onPress: disable }])} /></>
        ) : enroll ? (
          <>
            <Text>1. Add BLUFORCE to Google Authenticator, Authy or 1Password.</Text>
            <Button kind="outline" title="Open authenticator app" onPress={() => Linking.openURL(enroll.uri).catch(() => onError("No authenticator app found. Copy the setup key instead."))} />
            <Button kind="ghost" title={`Copy setup key: ${enroll.secret.slice(0, 8)}…`} onPress={() => Clipboard.setStringAsync(enroll.secret)} />
            <Text>2. Enter the 6-digit code it shows.</Text>
            <CodeInput value={code} onChange={setCode} />
            <Button title="Turn on" loading={busy} disabled={code.length !== 6} onPress={confirm} />
          </>
        ) : (
          <><Text muted>Add a code from an authenticator app when you sign in.</Text><Button kind="outline" title="Set up" onPress={start} /></>
        )}
      </Card>
    </Section>
  );
}

function PasswordSection({ hasEmail, onError }: { hasEmail: boolean; onError: (e: string | null) => void }) {
  const [pw, setPw] = useState(""); const [busy, setBusy] = useState(false); const [ok, setOk] = useState(false);
  if (!hasEmail) return null;
  const weak = pw.length < 10 || !/\d/.test(pw) || !/[A-Za-z]/.test(pw);
  async function save() {
    setBusy(true); onError(null); setOk(false);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) onError(error.code === "reauthentication_needed" ? "For your security, sign out and use “Forgot password” to change it." : error.message);
    else { setOk(true); setPw(""); }
  }
  return (
    <Section title="Password">
      <Card>
        <Input placeholder="New password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="new-password" />
        {ok && <Notice tone="ok">Password changed.</Notice>}
        <Button kind="outline" title="Change password" loading={busy} disabled={weak} onPress={save} />
      </Card>
    </Section>
  );
}
