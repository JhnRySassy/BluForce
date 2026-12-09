import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { api, ApiRequestError, errorMessage } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { stepStates, useApplication, type StepState } from "@/hooks/useApplication";
import { LogoMark } from "@/components/Logo";
import { IconTile, PButton, PCard, PError, PMut, PScreen, PText } from "@/components/pro";
import { Loading } from "@/components/ui";
import { palette } from "@/theme";

const STATE_UI: Record<StepState, { bg: string; fg: string; icon: React.ComponentProps<typeof Ionicons>["name"]; tag?: string; tagColor?: string }> = {
  done: { bg: "#14A44D", fg: palette.white, icon: "checkmark", tag: "DONE", tagColor: "#4ADE80" },
  review: { bg: "#FFB020", fg: palette.navy, icon: "time-outline", tag: "REVIEW", tagColor: "#FFB020" },
  fix: { bg: "#E5484D", fg: palette.white, icon: "alert", tag: "FIX", tagColor: "#FF8A8F" },
  todo: { bg: palette.navy3, fg: palette.white, icon: "ellipse-outline" },
};

/** Pro · Get verified checklist (design: BF-T-Verify), Under review (P1d), Action needed (P1f). */
export default function Verify() {
  const { profile, reloadProfile, switchMode } = useAuth();
  const q = useApplication();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  if (q.isLoading) return <Loading />;
  const a = q.data;
  if (!a) return <PScreen><PError message={errorMessage(q.error)} /><PButton title="Try again" onPress={() => q.refetch()} /></PScreen>;
  const st = stepStates(a, !!profile?.fullName);
  const refresh = async () => { await q.refetch(); await reloadProfile(); };

  if (a.status === "submitted" || a.status === "in_review") return <UnderReview submittedAt={a.submittedAt} st={st} onRefresh={refresh} refreshing={q.isRefetching} />;
  if (a.status === "rejected") {
    return (
      <PScreen footer={profile?.isCustomer ? <PButton title="Back to booking services" onPress={() => switchMode("customer")} /> : undefined}>
        <PText size={30} weight="display">Application not approved</PText>
        <PMut size={15}>Thanks for applying. We can’t approve your application right now. Contact support if you think this is a mistake.</PMut>
      </PScreen>
    );
  }
  const rejected = a.documents.filter((d) => d.status === "rejected");
  if (a.status === "action_needed" && rejected.length) return <ActionNeeded docs={rejected} />;

  const steps = [
    { key: "personal", t: "Personal info", d: profile?.fullName ?? "Your name", icon: "person-outline" as const, go: null },
    { key: "id", t: "Government ID + selfie", d: "ID photo · face match", icon: "card-outline" as const, go: "/pro/id" },
    { key: "nbi", t: "NBI clearance", d: st.nbi === "review" ? "Uploaded · in review" : "Photo or PDF", icon: "document-text-outline" as const, go: "/pro/nbi" },
    { key: "skills", t: "Skills & certificates", d: "TESDA NC, what you do", icon: "construct-outline" as const, go: "/pro/skills" },
    { key: "payout", t: "Payout account", d: "GCash or bank", icon: "wallet-outline" as const, go: "/pro/payout" },
    { key: "training", t: "Orientation & quiz", d: a.quizScore != null && a.quizScore < 16 ? `Quiz ${a.quizScore}/20 · retake to pass` : "15-minute video", icon: "play-circle-outline" as const, go: a.orientationDone ? "/pro/quiz" : "/pro/orientation" },
  ] as const;
  const doneCount = steps.filter((s) => st[s.key] === "done" || st[s.key] === "review").length;
  const next = steps.find((s) => st[s.key] === "todo" || st[s.key] === "fix");
  const pct = Math.round((doneCount / steps.length) * 100);

  async function submit() {
    setBusy(true); setErr(null);
    try { await api.post("/pro/application/submit"); await refresh(); }
    catch (e) {
      const problems = e instanceof ApiRequestError ? (e.details as { problems?: string[] } | undefined)?.problems : undefined;
      setErr(problems?.length ? problems.join("\n") : errorMessage(e));
    } finally { setBusy(false); }
  }

  return (
    <PScreen refreshing={q.isRefetching} onRefresh={() => q.refetch()} gap={20}
      footer={next ? <PButton title={`Continue: ${next.t}`} onPress={() => next.go && router.push(next.go as never)} /> : <PButton title="Submit for review" loading={busy} onPress={submit} />}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><LogoMark size={32} /><PText size={20} weight="display">BLUFORCE <PText size={20} weight="display" color={palette.volt}>Pro</PText></PText></View>
        {profile?.isCustomer && <PButton kind="ghost" title="Exit" onPress={() => switchMode("customer")} />}
      </View>
      <PText size={34} weight="display">Get verified,{"\n"}start earning.</PText>
      <PCard style={{ padding: 18, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}><PText weight="bold">{doneCount} of {steps.length} steps done</PText><PText size={13} weight="xbold" color={palette.volt}>{pct}%</PText></View>
        <View style={{ height: 8, borderRadius: 999, backgroundColor: palette.navy3 }}><View style={{ width: `${pct}%`, height: "100%", borderRadius: 999, backgroundColor: palette.volt }} /></View>
        <PMut size={13}>Review takes 1–2 business days after everything is in.</PMut>
      </PCard>
      <View style={{ gap: 10 }}>
        {steps.map((s) => {
          const state = st[s.key]; const ui = STATE_UI[state]; const isNext = next?.key === s.key;
          return (
            <PCard key={s.key} onPress={s.go ? () => router.push(s.go as never) : undefined}
              style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderColor: isNext ? palette.volt : palette.navy3, opacity: state === "todo" && !isNext ? 0.6 : 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1 }}>
                <IconTile icon={state === "todo" ? s.icon : ui.icon} bg={isNext ? palette.volt : ui.bg} fg={isNext ? palette.navy : ui.fg} size={40} />
                <View style={{ flex: 1 }}><PText weight="bold">{s.t}</PText><PMut size={12}>{s.d}</PMut></View>
              </View>
              {ui.tag ? <PText size={12} weight="xbold" color={ui.tagColor}>{ui.tag}</PText> : <Ionicons name="chevron-forward" size={20} color={isNext ? palette.volt : palette.proMut} />}
            </PCard>
          );
        })}
      </View>
      {err && <PError message={err} />}
    </PScreen>
  );
}

function UnderReview({ submittedAt, st, onRefresh, refreshing }: { submittedAt: string | null; st: ReturnType<typeof stepStates>; onRefresh: () => void; refreshing: boolean }) {
  const rows = [
    { t: "Submitted", s: submittedAt ? new Date(submittedAt).toLocaleDateString("en-PH", { month: "short", day: "numeric" }) : "", state: "done" as const },
    { t: "ID and selfie", s: st.id === "done" ? "Approved" : "In review", state: st.id === "done" ? "done" as const : "active" as const },
    { t: "NBI clearance", s: st.nbi === "done" ? "Approved" : "In review", state: st.nbi === "done" ? "done" as const : "queued" as const },
    { t: "Skills", s: st.skills === "done" ? "Approved" : "In review", state: st.skills === "done" ? "done" as const : "queued" as const },
    { t: "Approved", s: "", state: "queued" as const },
  ];
  return (
    <PScreen refreshing={refreshing} onRefresh={onRefresh} footer={<><PButton title="Refresh status" onPress={onRefresh} /><PButton kind="line" title="Contact support" onPress={() => router.push("/pro/settings")} /></>}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: "#3A2E00", alignItems: "center", justifyContent: "center" }}><Ionicons name="hourglass-outline" size={40} color="#FFB020" /></View>
        <PText size={30} weight="display" style={{ textAlign: "center" }}>We’re reviewing your documents</PText>
        <PMut size={15} style={{ textAlign: "center", maxWidth: 310 }}>Review takes 1–2 business days after everything is in. We’ll notify you as soon as it’s done.</PMut>
      </View>
      <PCard style={{ padding: 12 }}>
        {rows.map((r) => (
          <View key={r.t} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: r.state === "done" ? palette.volt : r.state === "active" ? "#FFB020" : palette.navy3 }}>{r.state === "done" && <Ionicons name="checkmark" size={15} color={palette.navy} />}</View>
            <PText size={14} weight="bold" color={r.state === "queued" ? palette.proMut : palette.white} style={{ flex: 1 }}>{r.t}</PText>
            <PMut size={12}>{r.s}</PMut>
          </View>
        ))}
      </PCard>
    </PScreen>
  );
}

const DOC_NAME: Record<string, string> = { government_id: "Government ID", selfie: "Selfie", nbi_clearance: "NBI clearance", certificate: "Skills certificate" };
const DOC_ROUTE: Record<string, string> = { government_id: "/pro/id", selfie: "/pro/id", nbi_clearance: "/pro/nbi", certificate: "/pro/skills" };

function ActionNeeded({ docs }: { docs: { id: string; type: string; note: string | null }[] }) {
  const first = docs[0]!;
  return (
    <PScreen footer={<><PButton title="Upload again" onPress={() => router.push(DOC_ROUTE[first.type] as never)} /><PButton kind="line" title="Contact support" onPress={() => router.push("/pro/settings")} /></>}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8 }}>
        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: "#3A1418", alignItems: "center", justifyContent: "center" }}><Ionicons name="alert-circle-outline" size={44} color="#FF8A8F" /></View>
        <PText size={30} weight="display" style={{ textAlign: "center" }}>{docs.length === 1 ? "One document needs a fix" : `${docs.length} documents need a fix`}</PText>
        <PMut size={15} style={{ textAlign: "center" }}>The rest is fine. Update {docs.length === 1 ? "this item" : "these items"} and we’ll review it again.</PMut>
      </View>
      {docs.map((d) => (
        <PCard key={d.id} onPress={() => router.push(DOC_ROUTE[d.type] as never)} style={{ padding: 16, flexDirection: "row", gap: 12 }}>
          <IconTile icon="document-text-outline" bg="#3A1418" fg="#FF8A8F" size={40} />
          <View style={{ flex: 1 }}><PText weight="bold">{DOC_NAME[d.type] ?? d.type}</PText><PMut size={13}>{d.note ?? "Please upload a clearer copy."}</PMut></View>
        </PCard>
      ))}
    </PScreen>
  );
}
