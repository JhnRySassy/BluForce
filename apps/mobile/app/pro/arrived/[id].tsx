import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { photos, pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { firstName } from "@/lib/format";
import { Btn, Card, ErrorNote, Lbl, Screen, T, Top } from "@/design/kit";
import { Ticks, UploadTile } from "@/design/pro";
import { C } from "@/design/tokens";

/** P4b · You’ve arrived (BF-T-Arrived): before photos, then the start code. */
export default function Arrived() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: b } = useProJob(id);
  const [shots, setShots] = useState<Record<string, { uri: string; path: string }>>({});
  const [busy, setBusy] = useState<string | null>(null); const [saving, setSaving] = useState(false); const [err, setErr] = useState<string | null>(null);
  const name = firstName(b?.customer.fullName) || "the customer";
  async function add(slot: string) {
    setErr(null);
    try {
      const img = await photos.choose("Before photo"); if (!img) return;
      setBusy(slot);
      const path = await photos.upload("job-photos", img, (n) => pro.photoUploadUrl(n));
      setShots((s) => ({ ...s, [slot]: { uri: img.uri, path } }));
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(null); }
  }
  async function start() {
    setSaving(true); setErr(null);
    try {
      const paths = Object.values(shots).map((s) => s.path);
      if (paths.length) qc.setQueryData(["pro-job", id], await pro.beforePhotos(id, paths));
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setSaving(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="You’ve arrived" titleSize={26} sub={b ? `${firstName(b.customer.fullName)} ${b.customer.fullName?.split(" ").slice(-1)[0]?.[0] ?? ""}. · ${b.address.line1}` : ""} fallback={`/pro/job/${id}`} />
      <Ticks items={[`Greet ${name} and confirm the issue together.`, "Check the unit before you touch it.", "Tell them what you’ll do and the price."]} />
      <Lbl>Before photos</Lbl>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <UploadTile style={{ flex: 1 }} icon="camera" title="Add photo" sub="Unit and issue" uri={shots.a?.uri} done={!!shots.a} busy={busy === "a"} onPress={() => add("a")} />
        <UploadTile style={{ flex: 1 }} icon="camera" title="Add photo" sub="Serial label" uri={shots.b?.uri} done={!!shots.b} busy={busy === "b"} onPress={() => add("b")} />
      </View>
      <Card style={{ padding: 16, gap: 12 }}>
        <T w={700}>Not home?</T>
        <T s={14} lh={1.5} c={C.pm}>Message or call first. If you can’t reach the customer, report it and we’ll take care of the rest.</T>
        <Btn kind="pline" title="Report an issue" onPress={() => router.push({ pathname: "/pro/report/[id]", params: { id, reason: "Customer not home" } })} />
      </Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title={Object.keys(shots).length ? "Save photos & enter start code" : "Continue to start code"} loading={saving} disabled={!!busy} onPress={start} /></View>
    </Screen>
  );
}
