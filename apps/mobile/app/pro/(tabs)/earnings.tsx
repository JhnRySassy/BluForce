import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import type { DueDTO } from "@bluforce/shared";
import { useEarnings } from "@/hooks/usePro";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { dayTime, pesoExact, pesoWhole, shortDate } from "@/lib/format";
import { Btn, Card, Chip, ErrorNote, Lbl, Row, Screen, Skeleton, T } from "@/design/kit";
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
      {q.isError && <ErrorNote message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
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
        <T s={12} c={C.night}>Online payments only · free once a day · arrives in minutes{e?.pendingCents ? ` · ${pesoWhole(e.pendingCents)} pending` : ""}</T>
      </View>
      {e?.due && (e.due.dueCents > 0 || e.due.pendingPayment) && <DueCard due={e.due} onChange={() => q.refetch()} />}
      <View style={{ gap: 8 }}>
        <Lbl>Recent</Lbl>
        {e?.recent?.length === 0 && <Card style={{ padding: 16 }}><T s={14} c={C.pm}>Finished jobs and cash-outs show up here.</T></Card>}
        {e?.recent?.map((r) => (
          <Card key={r.id} onPress={r.bookingId ? () => router.push(`/pro/earning/${r.bookingId}`) : r.kind === "payout" ? () => router.push("/pro/payouts") : undefined} style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
            <Row>
              <View style={{ flex: 1 }}><T s={14} w={700}>{r.title}</T><T s={12} c={C.pm}>{dayTime(r.at)}</T></View>
              <View style={{ alignItems: "flex-end" }}>
                <T s={14} w={700} c={r.cash ? C.white : r.amountCents > 0 ? C.pGreen : C.white}>{r.amountCents > 0 ? "+" : "−"}{pesoExact(Math.abs(r.amountCents))}</T>
                {r.cash && <T s={11} c={C.pm}>Kept in cash</T>}
              </View>
            </Row>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

/** What the pro owes BLUFORCE from cash jobs. Separate from the wallet: the wallet is online money only. */
function DueCard({ due, onChange }: { due: DueDTO; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pct = Math.min(1, due.limitCents > 0 ? due.dueCents / due.limitCents : 0);
  const tone = due.cashPaused ? "#FF8A90" : pct >= 0.8 ? C.caution : C.volt;
  async function pay() {
    setBusy(true); setErr(null);
    try {
      const r = await pro.payDue("gcash");
      if (r.checkoutUrl) await WebBrowser.openAuthSessionAsync(r.checkoutUrl, "bluforce://payment");
      onChange();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Card style={{ padding: 18, gap: 12, borderWidth: due.cashPaused ? 1.5 : 0, borderColor: "#FF8A90" }}>
      <Row align="flex-start">
        <View style={{ flex: 1 }}>
          <T s={11} w={800} ls={0.12} c={C.pm}>DUE TO BLUFORCE</T>
          <T d s={28}>{pesoExact(due.dueCents)}</T>
        </View>
        <Icon name="cash" size={26} color={C.pm} />
      </Row>
      <T s={12} lh={1.5} c={C.pm}>From your cash jobs: the platform fee and the customer’s service fee you collected. It’s taken from your next online earnings, or pay it now.</T>
      <View accessibilityLabel={`${Math.round(pct * 100)}% of the ${pesoWhole(due.limitCents)} limit`} style={{ height: 8, borderRadius: 999, backgroundColor: C.pTrack, overflow: "hidden" }}>
        <View style={{ width: `${Math.max(2, Math.round(pct * 100))}%`, height: 8, borderRadius: 999, backgroundColor: tone }} />
      </View>
      <Row>
        <T s={12} c={C.pm}>Limit {pesoWhole(due.limitCents)}</T>
        {due.payBy && <T s={12} w={700} c={due.pausedReason === "overdue" ? "#FF8A90" : C.white}>Pay by {shortDate(due.payBy)}</T>}
      </Row>
      {due.cashPaused && (
        <View style={{ flexDirection: "row", gap: 10, padding: 12, borderRadius: 14, backgroundColor: "#3B1417" }}>
          <Icon name="alert" size={18} color="#FF8A90" />
          <T s={13} lh={1.5} c={C.white} style={{ flex: 1 }}>
            {due.pausedReason === "limit" ? `You reached the ${pesoWhole(due.limitCents)} limit.` : `This is over ${due.maxDays} days unpaid.`} You’ll get online jobs only until it’s paid.
          </T>
        </View>
      )}
      {due.pendingPayment && <T s={12} c={C.caution}>Payment of {pesoExact(due.pendingPayment.amountCents)} is still processing.</T>}
      {err && <ErrorNote message={err} />}
      <Btn kind="volt" title={`Pay ${pesoExact(due.dueCents)} now with GCash`} loading={busy} disabled={due.dueCents <= 0} onPress={pay} style={{ minHeight: 48 }} />
    </Card>
  );
}
