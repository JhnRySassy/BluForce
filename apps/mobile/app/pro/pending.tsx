import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { stepStates, useApplication, type StepState } from "@/hooks/usePro";
import { shortDate } from "@/lib/format";
import { Btn, Card, Screen, T } from "@/design/kit";
import { Disc } from "@/design/pro";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** P1d · We’re reviewing your documents (BF-T-Pending) */
export default function Pending() {
  const { profile, reloadProfile } = useAuth();
  const q = useApplication();
  useEffect(() => { const t = setInterval(() => { void q.refetch(); void reloadProfile(); }, 30_000); return () => clearInterval(t); }, [q, reloadProfile]);
  useEffect(() => { if (profile?.proStatus === "approved") router.replace("/pro/approved"); else if (profile?.proStatus === "action_needed") router.replace("/pro/rejected"); }, [profile?.proStatus]);
  const a = q.data; const st = a ? stepStates(a, true) : null;
  const label = (s: StepState | undefined, prevDone: boolean) => (s === "done" ? "Approved" : s === "review" && prevDone ? "In review" : "Queued");
  const rows: [string, StepState | undefined][] = [["ID and selfie", st?.id], ["NBI clearance", st?.nbi], ["Skills", st?.skills]];
  let first = true;
  return (
    <Screen pad={[20, 20, 28]} gap={18} refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); void reloadProfile(); }}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8, paddingBottom: 6 }}>
        <Disc icon="clock" bg="#3A2E00" fg={C.caution} />
        <T d s={30} lh={1.08} center>We’re reviewing your documents</T>
        <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>Review takes 1–2 business days after everything is in. We’ll notify you as soon as it’s done.</T>
      </View>
      <Card style={{ padding: 12, gap: 2 }}>
        <Step tone="done" title="Submitted" right={a?.submittedAt ? shortDate(a.submittedAt) : ""} />
        {rows.map(([t, s]) => {
          const active = s === "review" && first; if (s === "review") first = false;
          const tone = s === "done" ? "done" : active ? "active" : "queued";
          return <Step key={t} tone={tone} title={t} right={label(s, active)} />;
        })}
        <Step tone="queued" title="Approved" right="" />
      </Card>
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title="View my application" onPress={() => router.push("/pro/verify")} />
        <Btn kind="pline" title="Contact support" onPress={() => router.push("/pro/help")} />
      </View>
    </Screen>
  );
}

function Step({ tone, title, right }: { tone: "done" | "active" | "queued"; title: string; right: string }) {
  const bg = tone === "done" ? C.volt : tone === "active" ? C.caution : C.p2;
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48 }}>
      <View style={{ width: 26, height: 26, borderRadius: 99, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>{tone === "done" && <Icon name="check" size={14} color={C.night} width={3} />}</View>
      <T s={14} w={700} c={tone === "queued" ? C.pm : C.white} flex>{title}</T>
      <T s={12} c={C.pm}>{right}</T>
    </View>
  );
}
