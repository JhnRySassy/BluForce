import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useBookingFlow } from "@/booking/BookingFlow";
import { account, bookings } from "@/services";
import { errorMessage } from "@/lib/api";
import { pesoWhole } from "@/lib/format";
import { Btn, Card, ErrorNote, In, Lbl, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I20 · Promos & credits (BF-Promos) */
export default function Promos() {
  const { draft, update } = useBookingFlow();
  const q = useQuery({ queryKey: ["promos"], queryFn: () => account.promos() });
  const [code, setCode] = useState(draft.promoCode ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function apply(c: string) {
    setErr(null);
    if (!draft.serviceId) {
      update((d) => d.setPromo(c));
      router.back();
      return;
    }
    setBusy(true);
    try {
      const quote = await bookings.quote({
        serviceId: draft.serviceId,
        proId: draft.proId ?? undefined,
        quantity: draft.quantity,
        promoCode: c,
        useCredits: true,
      });
      if (quote.discountCents <= 0)
        throw new Error("That code doesn’t apply to this booking.");
      update((d) => d.setPromo(c));
      router.back();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const credits = q.data?.creditsCents ?? 0;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Promos & credits" titleSize={26} fallback="/book/payment" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <In
            value={code}
            onChangeText={(v) => setCode(v.toUpperCase())}
            autoCapitalize="characters"
            placeholder="Enter promo code"
            accessibilityLabel="Promo code"
          />
        </View>
        <Btn
          title="Apply"
          loading={busy}
          disabled={code.trim().length < 3}
          onPress={() => apply(code.trim())}
          style={{ paddingHorizontal: 20 }}
        />
      </View>
      {err && <ErrorNote message={err} />}
      <Lbl>Available</Lbl>
      {(q.data?.promos ?? []).map((p) => {
        const applied = draft.promoCode === p.code;
        return (
          <Card
            key={p.id}
            onPress={() => apply(p.code)}
            style={{
              flexDirection: "row",
              gap: 12,
              alignItems: "center",
              paddingVertical: 14,
              paddingHorizontal: 16,
              minHeight: 84,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: C.warnBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="tag" size={22} color={C.warn} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T w={700}>{p.code}</T>
              <T s={13}>
                {p.description ||
                  (p.kind === "fixed"
                    ? `${pesoWhole(p.value)} off`
                    : `${p.value}% off`)}
              </T>
              <T s={12} mut>
                {p.endsAt
                  ? `Until ${new Date(p.endsAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                  : "Tap to apply at checkout"}
              </T>
            </View>
            <T s={12} w={800} c={applied ? C.ok : C.blue}>
              {applied ? "Applied" : "Apply"}
            </T>
          </Card>
        );
      })}
      <Card
        style={{
          flexDirection: "row",
          gap: 12,
          alignItems: "center",
          paddingVertical: 14,
          paddingHorizontal: 16,
          minHeight: 84,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            backgroundColor: C.warnBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="tag" size={22} color={C.warn} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T w={700}>Referral credits</T>
          <T s={13}>{pesoWhole(credits)} in your wallet</T>
          <T s={12} mut>
            Used first on your next booking
          </T>
        </View>
        <T s={12} w={800} c={C.ok}>
          Auto
        </T>
      </Card>
      <Lbl style={{ marginTop: 6 }}>How promos work</Lbl>
      <Card style={{ padding: 16 }}>
        <T s={13} lh={1.6} c={C.slate}>
          One promo per booking. Credits are used before your payment method.
          Promos can’t be combined with cash discounts from pros.
        </T>
      </Card>
    </Screen>
  );
}
