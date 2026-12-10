import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useEarnings } from "@/hooks/usePro";
import { dayTime, pesoWhole } from "@/lib/format";
import { Btn, Card, Chip, Lbl, Row, Screen, Skeleton, T } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const PER = [["today", "Today"], ["week", "This week"], ["month", "This month"]] as const;

/** P6 · Earnings (BF-T-Earnings) */
export default function Earnings() {
  const q = useEarnings();
  const [p, setP] = useState<(typeof PER)[number][0]>("week");
  const e = q.data; const per = e?.periods?.[p];
  const bars = per?.bars ?? []; const mx = Math.max(1, ...bars.map((b) => b.cents));
  const method = e?.payoutMethod ? (e.payoutMethod.type === "gcash" ? "GCash" : e.payoutMethod.bankName ?? "bank") : "GCash";
  return (
    <Screen nav refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <T d s={32}>Earnings</T>
      <View style={{ flexDirection: "row", gap: 8 }}>{PER.map(([k, n]) => <Chip key={k} label={n} on={p === k} onPress={() => setP(k)} />)}</View>
      {q.isLoading ? <Skeleton h={250} /> : (
        <Card style={{ padding: 20, gap: 14 }}>
          <Row align="flex-start">
            <View><T d s={40}>{pesoWhole(per?.totalCents ?? 0)}</T><T s={13} c={C.pm}>{per?.jobs ?? 0} job{per?.jobs === 1 ? "" : "s"} · after fees</T></View>
            {per?.changePct != null && (
              <View style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, backgroundColor: per.changePct >= 0 ? "#123D27" : "#3B1417" }}>
                <T s={12} w={800} c={per.changePct >= 0 ? C.pGreen : "#FF8A90"}>{per.changePct >= 0 ? "▲" : "▼"} {Math.abs(Math.round(per.changePct))}%</T>
              </View>
            )}
          </Row>
          <View accessibilityLabel="Earnings chart" style={{ height: 150, flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
            {bars.map((b, i) => (
              <View key={`${b.label}${i}`} style={{ flex: 1, alignItems: "center", gap: 6 }}>
                <View style={{ width: "100%", height: Math.max(4, Math.round((b.cents / mx) * 120)), borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: i === bars.length - 1 ? C.volt : C.blue }} />
                <T s={11} w={700} c={C.pm}>{b.label}</T>
              </View>
            ))}
          </View>
        </Card>
      )}
      <View style={{ padding: 18, borderRadius: 24, backgroundColor: C.volt, gap: 10, overflow: "hidden" }}>
        <Row>
          <View><T s={11} w={800} ls={0.12} c={C.night}>AVAILABLE TO CASH OUT</T><T d s={30} c={C.night}>{pesoWhole(e?.availableCents ?? 0)}</T></View>
          <Icon name="wallet" size={26} color={C.night} />
        </Row>
        <Btn title={`Cash out to ${method}`} style={{ minHeight: 48 }} disabled={!e || e.availableCents < (e.minCashOutCents ?? 0) || e.availableCents <= 0} onPress={() => router.push("/pro/cash-out")} />
        <View style={{ minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: C.night }}>
          <T s={14} w={800} c={C.volt} onPress={() => router.push("/pro/payouts")}>Payout history</T>
        </View>
        <T s={12} c={C.night}>Free once a day · arrives in minutes{e?.pendingCents ? ` · ${pesoWhole(e.pendingCents)} pending` : ""}</T>
      </View>
      <View style={{ gap: 8 }}>
        <Lbl>Recent</Lbl>
        {e?.recent?.length === 0 && <Card style={{ padding: 16 }}><T s={14} c={C.pm}>Finished jobs and cash-outs show up here.</T></Card>}
        {e?.recent?.map((r) => (
          <Card key={r.id} onPress={r.bookingId ? () => router.push(`/pro/earning/${r.bookingId}`) : r.kind === "payout" ? () => router.push("/pro/payouts") : undefined} style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
            <Row>
              <View style={{ flex: 1 }}><T s={14} w={700}>{r.title}</T><T s={12} c={C.pm}>{dayTime(r.at)}</T></View>
              <T s={14} w={700} c={r.amountCents > 0 ? C.pGreen : C.white}>{r.amountCents > 0 ? "+" : "−"}{pesoWhole(Math.abs(r.amountCents))}</T>
            </Row>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
