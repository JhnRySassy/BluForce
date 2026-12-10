import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { pro } from "@/services";
import { pesoExact, shortDate, firstName } from "@/lib/format";
import { Btn, Card, ErrorNote, Loading, Row, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** P6a · Job earnings (BF-T-EarningDetail) */
export default function EarningDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ["pro-job-earnings", id], queryFn: () => pro.jobEarnings(id) });
  if (q.isLoading) return <Loading />;
  const e = q.data;
  if (!e) return <Screen><ErrorNote message="Couldn’t load this job’s earnings." onRetry={() => q.refetch()} /></Screen>;
  const paid = e.paid ?? e.status === "Paid to your balance";
  const cash = e.cash ?? null;
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Job earnings" titleSize={26} sub={`${e.serviceName}${e.quantity > 1 ? ` × ${e.quantity}` : ""}${e.completedAt ? ` · ${shortDate(e.completedAt)}` : ""}`} fallback="/pro/earnings" />
      <Card style={{ padding: 18, gap: 12 }}>
        {e.lines.map((l) => <Row key={l.label}><T s={14}>{l.label}</T><T s={14}>{pesoExact(l.cents)}</T></Row>)}
        <View style={{ height: 1, backgroundColor: C.p2 }} />
        <Row><T s={14}>Job total</T><T s={14} w={700}>{pesoExact(e.jobTotalCents)}</T></Row>
        <Row><T s={14}>Platform fee ({e.platformFeeBps / 100}%)</T><T s={14}>−{pesoExact(e.platformFeeCents)}</T></Row>
        {e.tipCents > 0 && <Row><T s={14}>Tip</T><T s={14} c={C.pGreen}>+{pesoExact(e.tipCents)}</T></Row>}
        <View style={{ height: 1, backgroundColor: C.p2 }} />
        <Row><T s={14} w={800}>You earned</T><T s={20} w={700} c={C.volt}>{pesoExact(e.earnedCents)}</T></Row>
      </Card>
      {cash && (
        <Card style={{ padding: 18, gap: 12 }}>
          <T s={11} w={800} ls={0.12} c={C.pm}>CASH PAYMENT</T>
          <Row><T s={14}>Cash you collected</T><T s={14} w={700}>{pesoExact(cash.collectedCents)}</T></Row>
          <Row><T s={13} c={C.pm}>Includes the customer’s service fee</T><T s={13} c={C.pm}>{pesoExact(cash.serviceFeeCents)}</T></Row>
          <Row><T s={14}>Yours to keep</T><T s={14} c={C.pGreen}>{pesoExact(e.earnedCents)}</T></Row>
          <View style={{ height: 1, backgroundColor: C.p2 }} />
          <Row><T s={14} w={800}>Owed to BLUFORCE</T><T s={18} w={700}>{pesoExact(cash.remitCents)}</T></Row>
          <T s={12} lh={1.5} c={C.pm}>Platform fee + service fee. It’s added to your cash due and taken from your next online earnings, or you can pay it now in Earnings.</T>
        </Card>
      )}
      <Card style={{ padding: 16 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: paid ? "#14331F" : "#3A2E00", alignItems: "center", justifyContent: "center" }}><Icon name={paid ? "check" : "clock"} size={22} color={paid ? C.pGreen : C.caution} width={paid ? 3 : 2} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <T w={700}>{paid ? (cash ? "Kept in cash" : "Paid to your balance") : "Waiting for confirmation"}</T>
            <T s={13} lh={1.5} c={C.pm}>{paid ? (cash ? "You already have this money, so it isn’t added to your cash-out balance." : `Added after ${firstName(e.customerName) || "the customer"} confirmed the receipt. Service fees and promos don’t change what you earn.`) : "Your earnings land in your balance once the customer confirms the receipt."}</T>
          </View>
        </View>
      </Card>
      <View style={{ marginTop: "auto" }}><Btn kind="pline" title="Something looks wrong?" onPress={() => router.push("/pro/support")} /></View>
    </Screen>
  );
}
