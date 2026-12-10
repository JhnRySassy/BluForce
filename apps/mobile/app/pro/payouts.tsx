import { useState } from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { pro } from "@/services";
import { useEarnings } from "@/hooks/usePro";
import { dayTime, pesoWhole } from "@/lib/format";
import { Card, Chip, Empty, Row, Screen, Skeleton, T, Top } from "@/design/kit";
import { C } from "@/design/tokens";

const PAID = new Set(["sent"]);
const LABEL: Record<string, [string, string]> = { requested: ["PENDING", C.caution], approved: ["PENDING", C.caution], on_hold: ["ON HOLD", C.caution], sent: ["PAID", C.pGreen], failed: ["FAILED", "#FF8A90"] };

/** P6c · Payout history (BF-T-Payouts) */
export default function Payouts() {
  const q = useQuery({ queryKey: ["pro-payouts"], queryFn: () => pro.payouts() });
  const e = useEarnings();
  const [f, setF] = useState<"All" | "Paid" | "Pending">("All");
  const m = e.data?.payoutMethod;
  const to = m ? `${m.type === "gcash" ? "GCash" : m.bankName ?? "Bank"} •••• ${m.last4}` : "";
  const since = Date.now() - 30 * 86_400_000;
  const items = (q.data?.items ?? []).filter((p) => new Date(p.createdAt).getTime() >= since).filter((p) => f === "All" || (f === "Paid" ? PAID.has(p.status) : !PAID.has(p.status) && p.status !== "failed"));
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const paidMonth = (q.data?.items ?? []).filter((p) => PAID.has(p.status) && new Date(p.createdAt) >= month).reduce((s, p) => s + p.amountCents, 0);
  return (
    <Screen pad={[20, 20, 28]} gap={18} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Top title="Payout history" titleSize={26} sub="Last 30 days" fallback="/pro/earnings" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["All", "Paid", "Pending"] as const).map((x) => <Chip key={x} label={x} on={f === x} onPress={() => setF(x)} />)}</View>
      {q.isLoading ? <Skeleton h={200} /> : items.length === 0 ? <Empty icon="wallet" title="No payouts yet" body="Cash out from Earnings once you have a balance." /> : (
        <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
          {items.map((p, i) => { const [l, c] = LABEL[p.status] ?? ["PENDING", C.caution]; return (
            <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, borderBottomWidth: i < items.length - 1 ? 1 : 0, borderBottomColor: C.p2 }}>
              <View style={{ flex: 1 }}><T s={16} w={700}>{pesoWhole(p.amountCents)}</T><T s={12} c={C.pm}>{dayTime(p.createdAt).replace(/ \d.*$/, "")}{to ? ` · ${to}` : ""}</T></View>
              <T s={12} w={800} c={c}>{l}</T>
            </View>
          ); })}
        </Card>
      )}
      <Card style={{ padding: 14 }}><Row><T s={14}>Paid out this month</T><T s={14} w={700}>{pesoWhole(paidMonth)}</T></Row></Card>
    </Screen>
  );
}
