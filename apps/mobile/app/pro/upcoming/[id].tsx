import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useProJob } from "@/hooks/usePro";
import { pesoWhole, shortName, whenShort } from "@/lib/format";
import { Avatar, Btn, Card, Circle, Loading, Row, Screen, T, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** P4a · Upcoming job (BF-T-Upcoming) */
export default function Upcoming() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, isLoading } = useProJob(id);
  if (isLoading || !b) return <Loading />;
  const today = b.scheduledAt ? new Date(b.scheduledAt).toDateString() === new Date().toDateString() : true;
  const asked = b.status === "RESCHEDULE_REQUESTED";
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Upcoming job" titleSize={26} sub={`#${b.code}`} fallback="/pro/jobs" />
      <Card style={{ padding: 16, gap: 12 }}>
        <View style={{ alignSelf: "flex-start", paddingVertical: 5, paddingHorizontal: 12, borderRadius: 99, backgroundColor: asked ? C.caution : C.volt }}><T s={11} w={800} ls={0.1} c={C.night}>{asked ? "TIME CHANGE REQUESTED" : "SCHEDULED"}</T></View>
        <T d s={30} lh={1.1}>{whenShort(b.scheduledAt)}</T>
        <T s={14} c={C.pm}>Arrive within the 1-hour window.</T>
      </Card>
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Avatar name={b.customer.fullName} uri={b.customer.avatarUrl} size={48} radius={16} bg={C.blue} fg={C.white} fs={16} />
          <View style={{ flex: 1 }}><T w={700}>{shortName(b.customer.fullName)}</T><T s={12} c={C.pm}>{today ? b.address.line1 : `${b.address.city} · full address shows on the day`}</T></View>
          <Circle icon="send" a11y="Chat" onPress={() => router.push(`/pro/chat/${b.id}`)} />
          <Circle icon="phone" a11y="Call" onPress={() => router.push(`/pro/call/${b.id}`)} />
        </View>
      </Card>
      <Card style={{ padding: 16, gap: 12 }}>
        <Row><T s={14}>Service</T><T s={14} w={700}>{b.service.name}{b.quantity > 1 ? ` × ${b.quantity}` : ""}</T></Row>
        {b.description ? <Row align="flex-start"><T s={14}>Issue</T><T s={14} style={{ flexShrink: 1, textAlign: "right" }}>{b.description}</T></Row> : null}
        <Row><T s={14}>You earn</T><T s={14} w={700} c={C.volt}>{pesoWhole(b.price.proEarningsCents)}</T></Row>
      </Card>
      <View style={{ marginTop: "auto", gap: 10 }}>
        {asked ? <Btn kind="volt" title="Review time change" onPress={() => router.push(`/pro/reschedule/${b.id}`)} />
          : today ? <Btn kind="volt" title="Start trip" onPress={() => router.push(`/pro/job/${b.id}`)} /> : null}
        <Btn kind="pline" title="Request a new time" onPress={() => router.push({ pathname: "/pro/chat/[id]", params: { id: b.id, draft: "Hi! Can we move this booking to another time?" } })} />
        <Btn kind="pline" title="Cancel job" onPress={() => router.push(`/pro/cancel-job/${b.id}`)} />
      </View>
    </Screen>
  );
}
