import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { useProSettings } from "@/hooks/useProSettings";
import { IconTile, PButton, PCard, PChip, PError, PMut, PScreen, PText, PTop } from "@/components/pro";
import { fonts, palette } from "@/theme";
import { TextInput } from "react-native";

const toE164 = (v: string) => { const d = v.replace(/\D/g, ""); return d.startsWith("63") ? `+${d}` : d.startsWith("0") ? `+63${d.slice(1)}` : `+63${d}`; };

function Field({ label, ...p }: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 8 }}>
      <PText size={13} weight="bold" color={palette.proMut}>{label}</PText>
      <TextInput placeholderTextColor={palette.proMut} {...p} style={{ minHeight: 56, borderRadius: 14, borderWidth: 1.5, borderColor: palette.navy4, backgroundColor: palette.navy2, color: palette.white, paddingHorizontal: 16, fontFamily: fonts.bodySemi, fontSize: 15 }} />
    </View>
  );
}

/** P7g · Payout method + P7g2 Add bank account (design: BF-T-Payout, BF-T-AddBank). Account numbers are encrypted by the API. */
export default function Payout() {
  const qc = useQueryClient(); const s = useProSettings(); const cur = s.data?.payoutAccount;
  const [type, setType] = useState<"gcash" | "bank">("gcash");
  const [name, setName] = useState(""); const [mobile, setMobile] = useState(""); const [bank, setBank] = useState(""); const [acct, setAcct] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const valid = name.trim().length >= 2 && (type === "gcash" ? /^\+639\d{9}$/.test(toE164(mobile)) : bank.trim().length >= 2 && /^\d{6,20}$/.test(acct));
  async function save() {
    setBusy(true); setErr(null);
    try {
      await api.put("/pro/payout-account", type === "gcash" ? { type, accountName: name.trim(), mobileNumber: toE164(mobile) } : { type, accountName: name.trim(), bankName: bank.trim(), accountNumber: acct });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <PScreen footer={<PButton title="Save" loading={busy} disabled={!valid} onPress={save} />}>
      <PTop title="Payout method" fallback="/pro/verify" />
      {cur && (
        <PCard style={{ padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconTile icon={cur.type === "gcash" ? "phone-portrait-outline" : "business-outline"} size={40} />
            <View><PText weight="bold">{cur.type === "gcash" ? "GCash" : cur.bankName} •••• {cur.last4}</PText><PMut size={12}>{cur.accountName}</PMut></View>
          </View>
          <PText size={12} weight="xbold" color="#4ADE80">ACTIVE</PText>
        </PCard>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}><PChip label="GCash" on={type === "gcash"} onPress={() => setType("gcash")} /><PChip label="Bank account" on={type === "bank"} onPress={() => setType("bank")} /></View>
      <Field label="Account name (as registered)" value={name} onChangeText={setName} autoComplete="name" />
      {type === "gcash"
        ? <Field label="GCash mobile number" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="0917 555 8821" />
        : <><Field label="Bank" value={bank} onChangeText={setBank} placeholder="BDO, BPI, UnionBank…" /><Field label="Account number" value={acct} onChangeText={(v) => setAcct(v.replace(/\D/g, ""))} keyboardType="number-pad" /></>}
      <PCard style={{ padding: 16 }}><PMut size={13}>The name on your account must match your verified ID. Account numbers are encrypted and only the last 4 digits are shown.</PMut></PCard>
      {err && <PError message={err} />}
    </PScreen>
  );
}
