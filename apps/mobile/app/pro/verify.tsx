import { useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { welcomeSkippedKey } from "@/lib/proFlags";
import { View } from "react-native";
import { router, type Href } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { pro } from "@/services";
import { ApiRequestError, errorMessage } from "@/lib/api";
import { stepStates, useApplication, PASS_SCORE, latestDoc, type StepState } from "@/hooks/usePro";
import { Bar, Btn, Card, Circle, ErrorNote, Loading, Row, Screen, T, Tap } from "@/design/kit";
import { ProBrand } from "@/design/pro";
import { Icon, type IconName } from "@/design/Icon";
import { C } from "@/design/tokens";

const UI: Record<StepState, { bg: string; fg: string; icon: IconName; tag?: string; tc?: string }> = {
  done: { bg: C.go, fg: C.white, icon: "check", tag: "DONE", tc: C.pGreen },
  review: { bg: C.caution, fg: C.night, icon: "clock", tag: "REVIEW", tc: C.caution },
  fix: { bg: C.stop, fg: C.white, icon: "alert", tag: "FIX", tc: "#FF8A90" },
  todo: { bg: C.p2, fg: C.white, icon: "lock" },
};

/** P1 · Get verified checklist (BF-T-Verify) */
export default function Verify() {
  const { profile, reloadProfile } = useAuth();
  const q = useApplication();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  if (q.isLoading) return <Loading />;
  const a = q.data;
  if (!a) return <Screen><ErrorNote message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Screen>;
  const st = stepStates(a, !!profile?.fullName);
  const id = latestDoc(a, "government_id");
  const steps: { key: keyof typeof st; t: string; d: string; icon: IconName; d2?: string; go: Href | null }[] = [
    { key: "personal", t: "Personal info", d: "Name, address, birthday", icon: "user", go: null },
    { key: "id", t: "Government ID + selfie", d: st.id === "fix" ? id?.note ?? "Needs a clearer photo" : "ID photo · face match", icon: "card", go: "/pro/id" },
    { key: "nbi", t: "NBI clearance", d: st.nbi === "review" ? "Uploaded · in review" : st.nbi === "fix" ? latestDoc(a, "nbi_clearance")?.note ?? "Upload again" : st.nbi === "done" ? "Uploaded" : "Photo or PDF", icon: "doc", go: "/pro/nbi" },
    { key: "skills", t: "Skills & certificates", d: "TESDA NC, work photos", icon: "doc", go: "/pro/skills" },
    { key: "payout", t: "Payout account", d: "GCash or bank", icon: "wallet", go: "/pro/payout" },
    { key: "training", t: "Orientation & quiz", d: a.quizScore != null && a.quizScore < PASS_SCORE ? `Quiz ${a.quizScore}/20 · retake to pass` : "15-minute video", icon: "shield", go: a.orientationDone ? "/pro/quiz" : "/pro/orientation" },
  ];
  const doneCount = steps.filter((s) => st[s.key] !== "todo" && st[s.key] !== "fix").length;
  const next = steps.find((s) => st[s.key] === "todo" || st[s.key] === "fix");
  const pct = Math.round((doneCount / steps.length) * 100);
  async function submit() {
    setBusy(true); setErr(null);
    try { await pro.submitApplication(); await q.refetch(); await reloadProfile(); router.replace("/pro/pending"); }
    catch (e) {
      const problems = e instanceof ApiRequestError ? (e.details as { problems?: string[] } | undefined)?.problems : undefined;
      setErr(problems?.length ? problems.join("\n") : errorMessage(e));
    } finally { setBusy(false); }
  }
  // Progress is saved per step, so leaving is safe: Pro home keeps the "Get verified" card to pick up again.
  const later = () => { if (profile) void AsyncStorage.setItem(welcomeSkippedKey(profile.id), "1"); router.replace("/pro/home"); };
  const submitted = a.status === "submitted" || a.status === "in_review";
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()} gap={20}>
      <Row><ProBrand /><Circle d="M12 3a9 9 0 110 18 9 9 0 010-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.5 1.2-1.5 2.5M12 17h.01" a11y="Help" onPress={() => router.push("/pro/help")} /></Row>
      <T d s={34} lh={1.02}>{"Get verified,\nstart earning."}</T>
      <Card style={{ padding: 18, gap: 10 }}>
        <Row><T w={700}>{doneCount} of {steps.length} steps {submitted ? "submitted" : "done"}</T><T s={13} w={800} c={C.volt}>{pct}%</T></Row>
        <Bar pct={pct} h={8} />
        <T s={13} c={C.pm}>Review takes 1–2 business days after everything is in.</T>
      </Card>
      <View style={{ gap: 10 }}>
        {steps.map((s) => {
          const state = st[s.key]; const isNext = next?.key === s.key; const ui = isNext ? { bg: C.volt, fg: C.night, icon: s.icon } : state === "todo" ? { ...UI.todo, icon: s.icon } : UI[state];
          const locked = state === "todo" && !isNext;
          return (
            <Tap key={s.key} onPress={s.go ? () => router.push(s.go!) : undefined} a11y={s.t}
              style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderRadius: 24, backgroundColor: C.p1, borderWidth: 1, borderColor: isNext ? C.volt : C.p2, opacity: locked ? 0.6 : 1 }}>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center", flex: 1 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: ui.bg, alignItems: "center", justifyContent: "center" }}><Icon name={ui.icon} size={20} color={ui.fg} width={state === "done" && !isNext ? 3 : 2} /></View>
                <View style={{ flex: 1 }}><T w={700} c={C.white}>{s.t}</T><T s={12} c={state === "fix" ? "#FF8A90" : C.pm} lines={2}>{s.d}</T></View>
              </View>
              {isNext ? <Icon name="next" size={20} color={C.volt} /> : locked ? <Icon name="lock" size={20} color={C.white} /> : <T s={12} w={800} c={UI[state].tc}>{UI[state].tag}</T>}
            </Tap>
          );
        })}
      </View>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}>
        {submitted ? <Btn kind="volt" title="View review status" onPress={() => router.replace("/pro/pending")} />
          : next ? <Btn kind="volt" title={`Continue: ${next.t}`} onPress={() => next.go && router.push(next.go)} />
          : <Btn kind="volt" title="Submit for review" loading={busy} onPress={submit} />}
        {!submitted && (
          <Tap onPress={later} style={{ minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 4 }}>
            <T s={14} w={700} c={C.pm}>I’ll finish this later</T>
          </Tap>
        )}
      </View>
    </Screen>
  );
}
