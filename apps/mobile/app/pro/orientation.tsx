import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { env } from "@/lib/env";
import { Btn, Card, ErrorNote, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const CHAPTERS = [["How BLUFORCE works", "2 min"], ["Being on time and professional", "3 min"], ["Pricing and extra work", "4 min"], ["Safety and customer homes", "3 min"], ["Getting paid and ratings", "3 min"]] as const;

/** P1g · Orientation (BF-T-Orientation) — five chapters, then the quiz. */
export default function Orientation() {
  const qc = useQueryClient();
  const [watched, setWatched] = useState(0); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function play() {
    if (env.orientationVideoUrl) await WebBrowser.openBrowserAsync(env.orientationVideoUrl);
    setWatched(CHAPTERS.length);
  }
  async function quiz() {
    setBusy(true); setErr(null);
    try { await pro.completeOrientation(); await qc.invalidateQueries({ queryKey: ["application"] }); router.replace("/pro/quiz"); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Orientation" titleSize={26} sub="15 minutes" fallback="/pro/verify" />
      <View style={{ height: 200, borderRadius: 24, backgroundColor: C.pNav, borderWidth: 1, borderColor: C.p3, alignItems: "center", justifyContent: "center" }}>
        <Tap a11y="Play video" onPress={play} style={{ width: 72, height: 72, borderRadius: 99, backgroundColor: C.volt, alignItems: "center", justifyContent: "center" }}><Icon name="play" size={30} color={C.night} fill={C.night} /></Tap>
      </View>
      <Lbl>Chapters</Lbl>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {CHAPTERS.map(([t, m], i) => {
          const on = i < Math.max(2, watched);
          return (
            <Tap key={t} onPress={() => setWatched(Math.max(watched, i + 1))} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderBottomWidth: i < CHAPTERS.length - 1 ? 1 : 0, borderBottomColor: C.p2 }}>
              <View style={{ width: 28, height: 28, borderRadius: 99, backgroundColor: on ? C.volt : C.p2, alignItems: "center", justifyContent: "center" }}><T s={12} w={800} c={on ? C.night : C.pm}>{i + 1}</T></View>
              <T s={15} w={700} flex>{t}</T>
              <T s={12} c={C.pm}>{m}</T>
            </Tap>
          );
        })}
      </Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Take the quiz" loading={busy} onPress={quiz} /></View>
    </Screen>
  );
}
