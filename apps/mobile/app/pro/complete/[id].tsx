import { useState } from "react";
import { Alert, Image, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { bookings, catalog, photos, pro } from "@/services";
import { useQuery } from "@tanstack/react-query";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { checklistFor } from "@/lib/checklists";
import { pesoWhole } from "@/lib/format";
import { Btn, Circle, ErrorNote, In, Lbl, Loading, Row, Screen, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** P5 · Complete job (BF-T-Complete): after photos, checklist, final bill, notes → customer confirmation. */
export default function Complete() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: b, isLoading } = useProJob(id);
  const [shots, setShots] = useState<{ uri: string; path: string }[]>([]);
  const rules = useQuery({ queryKey: ["rules"], queryFn: () => catalog.rules(), staleTime: 600_000 });
  // tap once = done, twice = not applicable, three times = clear
  const [checks, setChecks] = useState<Record<string, "done" | "na">>({});
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false); const [saving, setSaving] = useState(false); const [err, setErr] = useState<string | null>(null);
  if (isLoading || !b) return <Loading />;
  // Admin-managed list per service; the built-in trade lists are only a fallback when none is set.
  const items = b.service.checklist?.length ? b.service.checklist : checklistFor(b.service.name);
  const all = items.every((i) => checks[i]) && shots.length > 0;
  const approved = b.extraWork.filter((e) => e.status === "approved");
  async function add() {
    setErr(null);
    try { const img = await photos.choose("After photo"); if (!img) return; setBusy(true); const path = await photos.upload("job-photos", img, (n) => pro.photoUploadUrl(n)); setShots((s) => [...s, { uri: img.uri, path }]); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  async function send() {
    setSaving(true); setErr(null);
    try {
      const done = await pro.complete(id, shots.map((s) => s.path), items.filter((i) => checks[i] === "done"));
      if (notes.trim())
        await bookings.send(id, `Notes from your pro: ${notes.trim()}`).catch(() =>
          Alert.alert("Job sent, but your note wasn’t delivered", "You can send it to the customer in the chat."));
      qc.setQueryData(["pro-job", id], done);
      void qc.invalidateQueries({ queryKey: ["pro-jobs"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); void qc.invalidateQueries({ queryKey: ["pro-earnings"] });
      router.replace(`/pro/rate-customer/${id}`);
    } catch (e) { setErr(errorMessage(e)); } finally { setSaving(false); }
  }
  const tiles = ["#2A3C6B", "#2E4A5E", "#3A3460"];
  return (
    <Screen>
      <Row><Circle onPress={() => router.back()} /><T d s={20}>Complete job</T><View style={{ width: 44 }} /></Row>
      <View style={{ gap: 10 }}>
        <Lbl>After photos · required</Lbl>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {shots.map((s, i) => <Image key={s.path} source={{ uri: s.uri }} style={{ width: "31.8%", height: 100, borderRadius: 18, backgroundColor: tiles[i % 3] }} />)}
          {shots.length < 6 && (
            <Tap a11y="Add after photo" onPress={add} disabled={busy} style={{ width: "31.8%", height: 100, borderRadius: 18, borderWidth: 2, borderStyle: "dashed", borderColor: "#3A4670", alignItems: "center", justifyContent: "center", gap: 4 }}>
              <Icon name="camera" size={22} color={C.pm} /><T s={11} w={700} c={C.pm}>{busy ? "Uploading…" : "Add"}</T>
            </Tap>
          )}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Lbl>Checklist</Lbl>
        <T s={12} c={C.pm}>Tap once when done, twice if it doesn’t apply to this job.</T>
        {items.map((t) => {
          const mark = checks[t];
          const on = mark === "done";
          const next = mark === undefined ? "done" : mark === "done" ? "na" : undefined;
          return (
            <Tap key={t} role="checkbox" a11y={`${t}${mark === "na" ? ", not applicable" : ""}`} onPress={() => setChecks((c) => { const n = { ...c }; if (next) n[t] = next; else delete n[t]; return n; })} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 24, backgroundColor: C.p1, borderWidth: 1, borderColor: C.p2 }}>
              <View style={{ width: 24, height: 24, borderRadius: 8, borderWidth: 2, borderColor: C.volt, backgroundColor: on ? C.volt : "transparent", alignItems: "center", justifyContent: "center" }}>{on && <Icon name="check" size={14} color={C.night} width={3} />}</View>
              <T s={14} w={700} flex c={mark === "na" ? C.pm : undefined}>{t}</T>
              {mark === "na" && <T s={11} w={800} c={C.pm}>N/A</T>}
            </Tap>
          );
        })}
      </View>
      <View style={{ padding: 18, gap: 10, borderRadius: 24, backgroundColor: C.p1, borderWidth: 1, borderColor: C.p2 }}>
        <Lbl>Final bill</Lbl>
        <Row><T s={14} c={C.pm}>{b.service.name}{b.quantity > 1 ? ` × ${b.quantity}` : ""}</T><T s={14}>{pesoWhole(b.price.jobPriceCents)}</T></Row>
        {approved.map((e) => <Row key={e.id}><T s={14} c={C.pm}>{e.description} (approved)</T><T s={14}>{pesoWhole(e.amountCents)}</T></Row>)}
        <Row style={{ paddingTop: 10, borderTopWidth: 1, borderStyle: "dashed", borderTopColor: C.p3 }}><T w={700}>You earn</T><T d s={24} c={C.volt}>{pesoWhole(b.price.proEarningsCents)}</T></Row>
        <T s={12} c={C.pm}>After the {(rules.data?.platformFeeBps ?? 1500) / 100}% platform fee. Released once the customer confirms, or automatically after {rules.data?.autoConfirmHours ?? 24} hrs.</T>
      </View>
      <In value={notes} onChangeText={setNotes} multiline placeholder="Notes for the customer (e.g. clean again in 6 months)" box={{ minHeight: 80 }} style={{ minHeight: 80 }} />
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}>
        {all ? <Btn kind="volt" title="Send for customer confirmation" loading={saving} onPress={send} />
          : <View style={{ minHeight: 56, borderRadius: 999, backgroundColor: C.pNav, alignItems: "center", justifyContent: "center" }}><T s={16} w={800} c="#5D6684">{shots.length ? "Complete the checklist" : "Add an after photo"}</T></View>}
      </View>
    </Screen>
  );
}
