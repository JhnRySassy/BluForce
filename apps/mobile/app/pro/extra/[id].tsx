import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { catalog, photos, pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { firstName, pesoWhole } from "@/lib/format";
import { Btn, Card, ErrorNote, Field, In, Row, Screen, T, Top } from "@/design/kit";
import { UploadTile } from "@/design/pro";
import { C } from "@/design/tokens";

/** P4h · Request extra work (BF-T-Extra) */
export default function Extra() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: b } = useProJob(id);
  const rules = useQuery({ queryKey: ["rules"], queryFn: () => catalog.rules() });
  const [what, setWhat] = useState(""); const [price, setPrice] = useState(""); const [note, setNote] = useState("");
  const [shot, setShot] = useState<{ uri: string; path: string } | null>(null);
  const [busy, setBusy] = useState(false); const [saving, setSaving] = useState(false); const [err, setErr] = useState<string | null>(null);
  const cents = Math.round(Number(price.replace(/[^\d.]/g, "")) * 100) || 0;
  const bps = rules.data?.platformFeeBps ?? 1500;
  const fee = Math.round((cents * bps) / 10_000);
  const name = firstName(b?.customer.fullName) || "the customer";
  async function photo() {
    setErr(null);
    try { const img = await photos.choose("Photo of the problem"); if (!img) return; setBusy(true); setShot({ uri: img.uri, path: await photos.upload("job-photos", img, (n) => pro.photoUploadUrl(n)) }); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  async function send() {
    setSaving(true); setErr(null);
    try {
      qc.setQueryData(["pro-job", id], await pro.extraWork(id, { description: what.trim(), amountCents: cents, ...(note.trim() ? { note: note.trim() } : {}), ...(shot ? { photoPath: shot.path } : {}) }));
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setSaving(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Request extra work" titleSize={26} sub={`Needs ${name}’s approval`} fallback={`/pro/job/${id}`} />
      <UploadTile icon="camera" title="Photo of the problem" sub="Helps the customer decide" uri={shot?.uri} done={!!shot} busy={busy} onPress={photo} />
      <Field label="What needs to be done"><In value={what} onChangeText={setWhat} placeholder="e.g. Capacitor replacement" /></Field>
      <Field label="Price (parts and labor)"><In value={price} onChangeText={(v) => setPrice(v.replace(/[^\d.]/g, ""))} keyboardType="decimal-pad" placeholder="₱0" left={<T s={15} w={600}>₱</T>} /></Field>
      <Field label="Note to customer"><In value={note} onChangeText={setNote} multiline placeholder="Explain why it’s needed" box={{ minHeight: 96 }} style={{ minHeight: 96 }} /></Field>
      <Card style={{ padding: 16, gap: 10 }}>
        <Row><T s={14}>Customer pays</T><T s={14}>{pesoWhole(cents)}</T></Row>
        <Row><T s={14}>Platform fee ({bps / 100}%)</T><T s={14}>−{pesoWhole(fee)}</T></Row>
        <View style={{ height: 1, backgroundColor: C.p2 }} />
        <Row><T s={14} w={800}>You earn</T><T s={14} w={800} c={C.volt}>{pesoWhole(cents - fee)}</T></Row>
      </Card>
      <T s={12} lh={1.5} c={C.pm}>Don’t start the extra work until {name} approves it in the app.</T>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Send for approval" loading={saving} disabled={what.trim().length < 3 || cents < 100 || busy} onPress={send} /></View>
    </Screen>
  );
}
