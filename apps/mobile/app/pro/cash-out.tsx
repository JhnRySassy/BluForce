import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useEarnings } from "@/hooks/usePro";
import { pesoWhole } from "@/lib/format";
import { Btn, Card, Chip, ErrorNote, Field, In, Lbl, Loading, Row, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** P6b · Cash out (BF-T-CashOut) */
export default function CashOut() {
  const qc = useQueryClient();
  const q = useEarnings(); const e = q.data;
  const [amount, setAmount] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (e && !amount) setAmount(String(Math.floor(e.availableCents / 100))); }, [e]); // eslint-disable-line react-hooks/exhaustive-deps
  if (q.isLoading || !e) return <Loading />;
  const cents = Math.round(Number(amount || 0) * 100);
  const all = cents === Math.floor(e.availableCents / 100) * 100;
  const m = e.payoutMethod;
  const to = m ? `${m.type === "gcash" ? "GCash" : m.bankName ?? "Bank"} •••• ${m.last4}` : null;
  const min = e.minCashOutCents ?? 0;
  async function go() {
    setBusy(true); setErr(null);
    try {
      const p = await pro.cashOut(cents);
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-earnings"] }), qc.invalidateQueries({ queryKey: ["pro-payouts"] }), qc.invalidateQueries({ queryKey: ["pro-dashboard"] })]);
      router.replace({ pathname: "/pro/cash-out-done", params: { id: p.id, amount: String(p.amountCents), to: to ?? "" } });
    } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Cash out" titleSize={26} fallback="/pro/earnings" />
      <Card style={{ padding: 20, gap: 12 }}>
        <Lbl>Available</Lbl>
        <T d s={44} lh={1}>{pesoWhole(e.availableCents)}</T>
        <T s={13} c={C.pm}>Earnings from completed and confirmed jobs</T>
      </Card>
      <Field label="Amount" error={cents > e.availableCents ? "That’s more than your balance." : cents > 0 && cents < min ? `The minimum is ${pesoWhole(min)}.` : null}>
        <In value={amount} onChangeText={(v) => setAmount(v.replace(/\D/g, ""))} keyboardType="number-pad" left={<T s={15} w={600}>₱</T>} />
      </Field>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[1000, 2000].filter((v) => v * 100 <= e.availableCents).map((v) => <Chip key={v} label={pesoWhole(v * 100)} on={cents === v * 100 && !all} onPress={() => setAmount(String(v))} />)}
        <Chip label="All" on={all} onPress={() => setAmount(String(Math.floor(e.availableCents / 100)))} />
      </View>
      <Lbl>Send to</Lbl>
      <Card style={{ padding: 14 }}>
        <Row>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center", flex: 1 }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#1F2A4D", alignItems: "center", justifyContent: "center" }}><Icon name="cash" size={22} color={C.volt} /></View>
            <View><T w={700}>{to ?? "No payout method"}</T><T s={12} c={C.pm}>{to ? "Verified" : "Add GCash or a bank account"}</T></View>
          </View>
          <Tap onPress={() => router.push("/pro/payout")} style={{ minHeight: 44, justifyContent: "center" }}><T s={14} w={800} c={C.volt}>{to ? "Change" : "Add"}</T></Tap>
        </Row>
      </Card>
      <Card style={{ padding: 16, gap: 10 }}>
        <Row><T s={14}>Cash-out fee</T><T s={14}>Free</T></Row>
        <Row><T s={14} w={800}>You receive</T><T s={14} w={800}>{pesoWhole(cents)}</T></Row>
      </Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title={`Cash out ${pesoWhole(cents)}`} loading={busy} disabled={!to || cents <= 0 || cents < min || cents > e.availableCents} onPress={go} /></View>
    </Screen>
  );
}
