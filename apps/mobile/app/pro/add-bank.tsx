import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { Btn, Card, ErrorNote, Field, In, Screen, T, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** P7h · Add a bank account (BF-T-AddBank) */
export default function AddBank() {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const [bank, setBank] = useState(""); const [name, setName] = useState(profile?.fullName ?? ""); const [num, setNum] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const digits = num.replace(/\D/g, "");
  async function save() {
    setBusy(true); setErr(null);
    try {
      await pro.setPayoutAccount({ type: "bank", bankName: bank.trim(), accountName: name.trim(), accountNumber: digits });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] }), qc.invalidateQueries({ queryKey: ["pro-earnings"] })]);
      router.dismissTo("/pro/me");
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Add a bank account" titleSize={26} fallback="/pro/payout" />
      <Field label="Bank"><In value={bank} onChangeText={setBank} placeholder="e.g. BDO Unibank" /></Field>
      <Field label="Account name"><In value={name} onChangeText={setName} autoCapitalize="words" /></Field>
      <Field label="Account number"><In value={num} onChangeText={(v) => setNum(v.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 "))} keyboardType="number-pad" placeholder="0000 0000 0000" /></Field>
      <Card style={{ padding: 16 }}><T s={14} lh={1.5} c={C.pm}>The account name must match your verified ID. Bank cash-outs may take longer than GCash.</T></Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save account" loading={busy} disabled={bank.trim().length < 2 || name.trim().length < 2 || digits.length < 8} onPress={save} /></View>
    </Screen>
  );
}
