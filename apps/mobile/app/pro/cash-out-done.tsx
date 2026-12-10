import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { pesoWhole } from "@/lib/format";
import { Btn, Card, Row, Screen, T } from "@/design/kit";
import { Disc } from "@/design/pro";
import { C } from "@/design/tokens";

/** P6d · Cash out requested (BF-T-CashOutDone) */
export default function CashOutDone() {
  const { id, amount, to } = useLocalSearchParams<{ id: string; amount: string; to: string }>();
  const where = to?.split(" ")[0] || "your account";
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8, paddingBottom: 6 }}>
        <Disc icon="checkCircle" bg={C.volt} fg={C.night} />
        <T d s={30} lh={1.08} center>Cash out requested</T>
        <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>We’re sending your money to {where}. You’ll get a notification when it arrives.</T>
      </View>
      <Card style={{ padding: 16, gap: 10 }}>
        <Row><T s={14}>Amount</T><T s={14} w={700}>{pesoWhole(Number(amount ?? 0))}</T></Row>
        {to ? <Row><T s={14}>To</T><T s={14}>{to}</T></Row> : null}
        <Row><T s={14}>Reference</T><T s={14}>CO-{(id ?? "").replace(/-/g, "").slice(0, 6).toUpperCase()}</T></Row>
      </Card>
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title="Done" onPress={() => router.dismissTo("/pro/earnings")} />
        <Btn kind="pline" title="View payout history" onPress={() => router.replace("/pro/payouts")} />
      </View>
    </Screen>
  );
}
