import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useProJob } from "@/hooks/usePro";
import { pesoWhole, shortName, whenShort } from "@/lib/format";
import { Btn, Card, Row, Screen, T } from "@/design/kit";
import { Disc } from "@/design/pro";
import { C } from "@/design/tokens";

/** P3c · Job accepted (BF-T-Accepted) */
export default function Accepted() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b } = useProJob(id);
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8, paddingBottom: 6 }}>
        <Disc icon="checkCircle" bg={C.volt} fg={C.night} />
        <T d s={30} lh={1.08} center>Job accepted</T>
        <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>{b ? `${shortName(b.customer.fullName)} has been notified.` : "The customer has been notified."} Head over when it’s time.</T>
      </View>
      {b && (
        <Card style={{ padding: 16, gap: 10 }}>
          <Row><T s={14}>Service</T><T s={14} w={700}>{b.service.name}{b.quantity > 1 ? ` × ${b.quantity}` : ""}</T></Row>
          <Row><T s={14}>When</T><T s={14}>{whenShort(b.scheduledAt)}</T></Row>
          <Row><T s={14}>Where</T><T s={14} lines={1} style={{ flexShrink: 1, textAlign: "right" }}>{b.address.line1}</T></Row>
          <View style={{ height: 1, backgroundColor: C.p2 }} />
          <Row><T s={14} w={800}>You earn</T><T s={14} w={800} c={C.volt}>{pesoWhole(b.price.proEarningsCents)}</T></Row>
        </Card>
      )}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title="View job" onPress={() => router.replace(`/pro/job/${id}`)} />
        <Btn kind="pline" title="Back to Home" onPress={() => router.replace("/pro/home")} />
      </View>
    </Screen>
  );
}
