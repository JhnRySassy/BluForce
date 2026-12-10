import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { toE164 } from "@/app-helpers/phone";
import { useProSettings } from "@/hooks/usePro";
import { Btn, Card, ErrorNote, Field, In, Row, Screen, T, Top } from "@/design/kit";
import { Ln } from "@/design/pro";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** P7g · Payout method (BF-T-Payout) — also step 5 of verification. */
export default function Payout() {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const q = useProSettings(); const acc = q.data?.payoutAccount;
  const [mobile, setMobile] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (!mobile && profile?.phone) setMobile(profile.phone.replace(/^\+63(\d{3})(\d{3})(\d{4})$/, "+63 $1 $2 $3")); }, [profile?.phone]); // eslint-disable-line react-hooks/exhaustive-deps
  const valid = /^\+639\d{9}$/.test(toE164(mobile));
  async function save() {
    setBusy(true); setErr(null);
    try {
      await pro.setPayoutAccount({ type: "gcash", accountName: q.data?.fullName ?? profile?.fullName ?? "", mobileNumber: toE164(mobile) });
      await Promise.all([qc.invalidateQueries({ queryKey: ["pro-settings"] }), qc.invalidateQueries({ queryKey: ["application"] }), qc.invalidateQueries({ queryKey: ["pro-earnings"] })]);
      router.back();
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Payout method" titleSize={26} fallback="/pro/me" />
      {acc && (
        <Card style={{ padding: 16 }}>
          <Row>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center", flex: 1 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#1F2A4D", alignItems: "center", justifyContent: "center" }}><Icon name="cash" size={22} color={C.volt} /></View>
              <View><T w={700}>{acc.type === "gcash" ? "GCash" : acc.bankName} •••• {acc.last4}</T><T s={12} c={C.pm}>Default · Verified</T></View>
            </View>
            <T s={12} w={800} c={C.pGreen}>ACTIVE</T>
          </Row>
        </Card>
      )}
      <Field label="GCash mobile number"><In value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="+63 917 123 4567" /></Field>
      <Card style={{ padding: 16 }}><T s={14} lh={1.5} c={C.pm}>The name on your GCash account must match your verified ID. We’ll send a request to confirm any change.</T></Card>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        <Ln d="M12 5v14M5 12h14" title="Add a bank account" onPress={() => router.push("/pro/add-bank")} last chevron={false} />
      </Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save" loading={busy} disabled={!valid} onPress={save} /></View>
    </Screen>
  );
}
