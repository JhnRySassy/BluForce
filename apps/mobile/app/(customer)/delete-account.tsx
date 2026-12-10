import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { pesoWhole } from "@/lib/format";
import { Btn, Card, ErrorNote, Lbl, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I14c · Delete account (BF-DeleteAccount) */
export default function DeleteAccount() {
  const { signOut } = useAuth();
  const s = useQuery({
    queryKey: ["me-summary"],
    queryFn: () => account.summary(),
  });
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function del() {
    setBusy(true);
    setErr(null);
    try {
      await account.deleteAccount();
      await signOut();
    } catch (e) {
      setErr(errorMessage(e));
      setBusy(false);
    }
  }
  const lose = [
    "Your booking history and receipts",
    "Saved addresses and payment methods",
    `${s.data ? pesoWhole(s.data.creditsCents) : "Your"} in wallet credits and any unused promos`,
  ];
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Delete account" titleSize={26} fallback="/privacy" />
      <View
        style={{
          flexDirection: "row",
          gap: 12,
          alignItems: "flex-start",
          padding: 16,
          borderRadius: 22,
          backgroundColor: C.badBg,
        }}
      >
        <Icon name="alert" size={22} color="#6B1117" />
        <T s={14} lh={1.5} c="#6B1117" flex>
          <T s={14} w={700} c="#6B1117">
            This can’t be undone.
          </T>{" "}
          Your account and data will be removed after you confirm.
        </T>
      </View>
      <Lbl>You will lose</Lbl>
      <Card style={{ padding: 16, gap: 12 }}>
        {lose.map((t) => (
          <View key={t} style={{ flexDirection: "row", gap: 10 }}>
            <Icon name="check" size={18} color={C.night} width={3} />
            <T s={14} flex>
              {t}
            </T>
          </View>
        ))}
      </Card>
      <Tap
        role="checkbox"
        a11y="I understand and want to delete my account."
        onPress={() => setOk(!ok)}
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          gap: 12,
          minHeight: 48,
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            borderWidth: 2,
            borderColor: ok ? C.red : C.line2,
            backgroundColor: ok ? C.red : C.white,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {ok && <Icon name="check" size={14} color={C.white} width={3} />}
        </View>
        <T s={14} w={700} lh={1.4} flex>
          I understand and want to delete my account.
        </T>
      </Tap>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        {ok ? (
          <Btn
            kind="red"
            title="Delete my account"
            loading={busy}
            onPress={del}
          />
        ) : (
          <View
            style={{
              minHeight: 56,
              borderRadius: 999,
              backgroundColor: C.line2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T s={16} w={800} c={C.slate}>
              Delete my account
            </T>
          </View>
        )}
        <Btn
          kind="line"
          title="Keep my account"
          onPress={() => router.back()}
        />
      </View>
    </Screen>
  );
}
