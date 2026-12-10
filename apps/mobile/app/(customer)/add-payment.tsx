import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { account, cardTokenizer } from "@/services";
import { errorMessage } from "@/lib/api";
import { toE164 } from "@/app-helpers/phone";
import {
  Btn,
  Card,
  Check,
  ErrorNote,
  Field,
  In,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I10 · Add payment method (BF-AddPayment) */
export default function AddPayment() {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const [tab, setTab] = useState<"card" | "gcash">("card");
  const [num, setNum] = useState("");
  const [name, setName] = useState(profile?.fullName ?? "");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  const [save, setSave] = useState(true);
  const [mobile, setMobile] = useState(profile?.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const done = async () => {
    await qc.invalidateQueries({ queryKey: ["wallet"] });
    await qc.invalidateQueries({ queryKey: ["me-summary"] });
    router.back();
  };
  async function addCard() {
    setBusy(true);
    setErr(null);
    try {
      const [mm, yy] = exp.split("/").map((x) => Number(x.trim()));
      if (!mm || !yy || mm > 12)
        throw new Error("Enter the expiry as MM / YY.");
      const tok = await cardTokenizer.tokenize({
        number: num,
        expMonth: mm,
        expYear: yy < 100 ? 2000 + yy : yy,
        cvc: cvv,
        name,
      });
      if (save) await account.addPaymentMethod({ type: "card", ...tok });
      await done();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function addGcash() {
    setBusy(true);
    setErr(null);
    try {
      await account.addPaymentMethod({
        type: "gcash",
        mobileNumber: toE164(mobile),
      });
      await done();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const groups = (v: string) =>
    v
      .replace(/\D/g, "")
      .slice(0, 19)
      .replace(/(\d{4})(?=\d)/g, "$1 ");
  const expFmt = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 4);
    return d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d;
  };
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Add payment method" titleSize={26} fallback="/wallet" />
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: "row",
          gap: 4,
          padding: 4,
          borderRadius: 999,
          backgroundColor: C.line,
        }}
      >
        {(["card", "gcash"] as const).map((k) => (
          <Tap
            key={k}
            role="tab"
            a11y={k === "card" ? "Card" : "GCash"}
            onPress={() => {
              setTab(k);
              setErr(null);
            }}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 999,
              backgroundColor: tab === k ? C.night : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T s={15} w={800} c={tab === k ? C.white : C.night}>
              {k === "card" ? "Card" : "GCash"}
            </T>
          </Tap>
        ))}
      </View>
      {tab === "card" ? (
        <>
          <View style={{ gap: 14 }}>
            <Field label="Card number">
              <In
                value={num}
                onChangeText={(v) => setNum(groups(v))}
                keyboardType="number-pad"
                placeholder="1234 5678 9012 3456"
                autoComplete="cc-number"
              />
            </Field>
            <Field label="Name on card">
              <In value={name} onChangeText={setName} autoComplete="name" />
            </Field>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field label="Expiry">
                  <In
                    value={exp}
                    onChangeText={(v) => setExp(expFmt(v))}
                    keyboardType="number-pad"
                    placeholder="MM / YY"
                    autoComplete="cc-exp"
                  />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="CVV">
                  <In
                    value={cvv}
                    onChangeText={(v) =>
                      setCvv(v.replace(/\D/g, "").slice(0, 4))
                    }
                    keyboardType="number-pad"
                    placeholder="123"
                    secureTextEntry
                    autoComplete="cc-csc"
                  />
                </Field>
              </View>
            </View>
            <Tap
              role="checkbox"
              a11y="Save for future bookings"
              onPress={() => setSave(!save)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 48,
              }}
            >
              <Check on={save} />
              <T s={14} w={700}>
                Save for future bookings
              </T>
            </Tap>
            <View
              style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
            >
              <Icon name="lock" size={16} color={C.slate} />
              <T s={12} c={C.slate}>
                Card details are encrypted. We never store your CVV.
              </T>
            </View>
            {!cardTokenizer.enabled && (
              <T s={12} w={700} c={C.warn}>
                Cards aren’t switched on yet for this app. Use GCash for now.
              </T>
            )}
          </View>
          {err && <ErrorNote message={err} />}
          <View style={{ marginTop: "auto" }}>
            <Btn
              title="Add card"
              loading={busy}
              disabled={
                num.replace(/\D/g, "").length < 13 ||
                exp.length < 7 ||
                cvv.length < 3 ||
                !name.trim()
              }
              onPress={addCard}
            />
          </View>
        </>
      ) : (
        <>
          <View style={{ gap: 14 }}>
            <Field label="GCash mobile number">
              <In
                value={mobile}
                onChangeText={setMobile}
                keyboardType="phone-pad"
                placeholder="+63 917 123 4567"
              />
            </Field>
            <Card
              style={{
                padding: 16,
                flexDirection: "row",
                gap: 12,
                alignItems: "flex-start",
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: C.infoBg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="device" size={22} color={C.blue} />
              </View>
              <T s={14} lh={1.55} c={C.slate} flex>
                We’ll send a request to your GCash app. Approve it there to link
                your account. No money moves until you confirm a receipt.
              </T>
            </Card>
          </View>
          {err && <ErrorNote message={err} />}
          <View style={{ marginTop: "auto" }}>
            <Btn
              title="Link GCash"
              loading={busy}
              disabled={!/^\+639\d{9}$/.test(toE164(mobile))}
              onPress={addGcash}
            />
          </View>
        </>
      )}
    </Screen>
  );
}
