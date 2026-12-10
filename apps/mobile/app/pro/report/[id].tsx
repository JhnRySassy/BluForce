import { useState } from "react";
import { Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { photos, pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { Btn, Card, Chip, ErrorNote, Field, In, Lbl, Screen, T, Top } from "@/design/kit";
import { UploadTile } from "@/design/pro";
import { C } from "@/design/tokens";

const REASONS = ["Customer not home", "Wrong address", "Unsafe situation", "Asked to pay off-app", "Something else"];

/** P4i · Report an issue (BF-T-ReportIssue) */
export default function ReportIssue() {
  const { id, reason: r0 } = useLocalSearchParams<{ id: string; reason?: string }>();
  const [reason, setReason] = useState(r0 && REASONS.includes(r0) ? r0 : REASONS[0]!);
  const [details, setDetails] = useState("");
  const [shots, setShots] = useState<{ uri: string; path: string }[]>([]);
  const [busy, setBusy] = useState(false); const [saving, setSaving] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  async function add() {
    setErr(null);
    try { const img = await photos.choose("Add photos"); if (!img) return; setBusy(true); const path = await photos.upload("job-photos", img, (n) => pro.photoUploadUrl(n)); setShots((s) => [...s, { uri: img.uri, path }]); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  async function send() {
    setSaving(true); setErr(null);
    try { await pro.report(id, { reason, details: details.trim() || reason, photoPaths: shots.map((s) => s.path), type: reason === "Unsafe situation" ? "safety" : "pro_report" }); setSent(true); }
    catch (e) { setErr(errorMessage(e)); } finally { setSaving(false); }
  }
  if (sent) {
    return (
      <Screen pad={[20, 20, 28]} gap={18}>
        <Top title="Report sent" titleSize={26} fallback={`/pro/job/${id}`} />
        <Card style={{ padding: 16, gap: 8 }}><T w={700}>Thanks. Our team is on it.</T><T s={14} lh={1.5} c={C.pm}>We’ll message you in the app within 15 minutes. If the customer isn’t home, wait for our reply before leaving.</T></Card>
        <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Back to job" onPress={() => router.back()} /></View>
      </Screen>
    );
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Report an issue" titleSize={26} fallback={`/pro/job/${id}`} />
      <Lbl>What happened?</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{REASONS.map((x) => <Chip key={x} label={x} on={reason === x} onPress={() => setReason(x)} />)}</View>
      <Field label="Tell us more"><In value={details} onChangeText={setDetails} multiline placeholder="What happened and when?" box={{ minHeight: 130 }} style={{ minHeight: 130 }} /></Field>
      <UploadTile icon="camera" title={shots.length ? `${shots.length} photo${shots.length > 1 ? "s" : ""} added` : "Add photos"} sub="Optional" done={shots.length > 0} uri={shots[shots.length - 1]?.uri} busy={busy} onPress={add} />
      <Card style={{ padding: 16, gap: 10 }}>
        <T w={700} c="#FF8A90">In danger?</T>
        <T s={14} lh={1.5} c={C.pm}>Leave and call local emergency services first.</T>
        <Btn kind="red" title="Call 911" icon="phone" onPress={() => Linking.openURL("tel:911")} />
      </Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Send report" loading={saving} disabled={busy} onPress={send} /></View>
    </Screen>
  );
}
