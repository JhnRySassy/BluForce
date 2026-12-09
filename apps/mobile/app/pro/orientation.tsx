import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { PButton, PCard, PError, PLabel, PMut, PScreen, PText, PTop } from "@/components/pro";
import { palette } from "@/theme";

const CHAPTERS = [
  { t: "How BLUFORCE works", m: "2 min", b: "Chat, payments and changes all go through BLUFORCE. It protects you if anything goes wrong, and off-app deals get accounts suspended." },
  { t: "Being on time and professional", m: "3 min", b: "Message the customer if you’re late. At the door, ask for the 4-digit start code; the job only starts once you enter it." },
  { t: "Pricing and extra work", m: "4 min", b: "Found more to fix? Send an extra-work request with the price. Start only after the customer approves it in the app." },
  { t: "Safety and customer homes", m: "3 min", b: "If you feel unsafe, leave and file a safety report. Never work on live electrical lines. Tell the customer right away about any damage." },
  { t: "Getting paid and ratings", m: "3 min", b: "Test your work, clean up and take after-photos. When the customer confirms, your earnings are released. Ratings and cancellations affect your offers." },
];

/** P1g · Orientation (design: BF-T-Orientation). Chapters open as text until a video URL is added. */
export default function Orientation() {
  const qc = useQueryClient();
  const [open, setOpen] = useState<number | null>(0); const [seen, setSeen] = useState<Set<number>>(new Set([0]));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  async function done() {
    setBusy(true); setErr(null);
    try { await api.post("/pro/application/orientation"); await qc.invalidateQueries({ queryKey: ["application"] }); router.replace("/pro/quiz"); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  const all = seen.size === CHAPTERS.length;
  return (
    <PScreen footer={<><PButton title="Take the quiz" disabled={!all} loading={busy} onPress={done} />{!all && <PMut size={12} style={{ textAlign: "center" }}>Open all {CHAPTERS.length} chapters to continue.</PMut>}</>}>
      <PTop title="Orientation" sub="15 minutes" fallback="/pro/verify" />
      <View style={{ height: 200, borderRadius: 24, backgroundColor: palette.blue, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: palette.volt, alignItems: "center", justifyContent: "center" }}><Ionicons name="play" size={30} color={palette.navy} style={{ marginLeft: 4 }} /></View>
        <PText size={13} weight="bold" style={{ marginTop: 10 }}>{open != null ? CHAPTERS[open]!.t : "BLUFORCE Pro standards"}</PText>
      </View>
      <PLabel>Chapters</PLabel>
      <PCard style={{ paddingHorizontal: 16 }}>
        {CHAPTERS.map((c, i) => (
          <Pressable key={c.t} accessibilityRole="button" onPress={() => { setOpen(open === i ? null : i); setSeen(new Set([...seen, i])); }}
            style={{ paddingVertical: 14, borderBottomWidth: i < CHAPTERS.length - 1 ? 1 : 0, borderColor: palette.navy3, gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: seen.has(i) ? palette.volt : palette.navy3, alignItems: "center", justifyContent: "center" }}>
                {seen.has(i) ? <Ionicons name="checkmark" size={16} color={palette.navy} /> : <PText size={13} weight="xbold">{i + 1}</PText>}
              </View>
              <PText weight="bold" style={{ flex: 1 }}>{c.t}</PText>
              <PMut size={12}>{c.m}</PMut>
            </View>
            {open === i && <PMut size={14} style={{ paddingLeft: 40 }}>{c.b}</PMut>}
          </Pressable>
        ))}
      </PCard>
      {err && <PError message={err} />}
    </PScreen>
  );
}
