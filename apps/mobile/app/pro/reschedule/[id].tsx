import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { firstName, shortName, whenShort } from "@/lib/format";
import { Btn, Card, ErrorNote, Loading, Row, Screen, T, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** P4e · Time change request (BF-T-Reschedule) */
export default function Reschedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: b, isLoading } = useProJob(id);
  const decide = useMutation({
    mutationFn: (accept: boolean) => pro.decideReschedule(id, accept),
    onSuccess: (_r, accept) => { void qc.invalidateQueries({ queryKey: ["pro-jobs"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); router.replace(accept ? `/pro/upcoming/${id}` : "/pro/jobs"); },
  });
  if (isLoading || !b) return <Loading />;
  const name = firstName(b.customer.fullName) || "the customer";
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Time change request" titleSize={26} sub={`#${b.code}`} fallback="/pro/home" />
      <Card style={{ padding: 16, gap: 12 }}>
        <T w={700}>{shortName(b.customer.fullName)} asked to move this job</T>
        <Row><T s={14} c={C.pm}>Before</T><T s={14} c={C.pm} style={{ textDecorationLine: "line-through" }}>{whenShort(b.scheduledAt)}</T></Row>
        <Row><T s={14} c={C.pm}>New</T><T s={18} w={700}>{b.reschedule ? whenShort(b.reschedule.proposedAt) : "—"}</T></Row>
      </Card>
      <Card style={{ padding: 16 }}><T s={14} lh={1.5} c={C.pm}>If you can’t make it, say no and we’ll rematch {name} with another pro. Your rating isn’t affected.</T></Card>
      {decide.error && <ErrorNote message={errorMessage(decide.error)} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title="Accept new time" disabled={!b.reschedule} loading={decide.isPending && decide.variables} onPress={() => decide.mutate(true)} />
        <Btn kind="pline" title="Suggest another time" onPress={() => router.push({ pathname: "/pro/chat/[id]", params: { id, draft: "I can’t make that time. Would another time work for you?" } })} />
        <Btn kind="pline" title="Decline" loading={decide.isPending && !decide.variables} onPress={() => decide.mutate(false)} />
      </View>
    </Screen>
  );
}
