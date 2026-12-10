import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { PaymentMethod } from "@bluforce/shared";
import { useBookingFlow } from "@/booking/BookingFlow";
import { account } from "@/services";
import { Btn, H, Screen, Steps, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

interface Option {
  key: string;
  method: PaymentMethod;
  name: string;
  sub: string;
  color: string;
  letter: string;
  label: string;
  add?: boolean;
}

/** G3 · Payment (BF-Payment) */
export default function Payment() {
  const { draft, update } = useBookingFlow();
  const wallet = useQuery({
    queryKey: ["wallet"],
    queryFn: () => account.wallet(),
  });
  const methods = wallet.data?.methods ?? [];
  const saved = (t: "gcash" | "paymaya" | "card") =>
    methods.find((m) => m.type === t);
  const g = saved("gcash"),
    m = saved("paymaya"),
    c = saved("card");
  const options: Option[] = [
    {
      key: "gcash",
      method: "gcash",
      name: "GCash",
      sub: g ? `•••• ${g.last4}` : "Pay in the GCash app",
      color: C.blue,
      letter: "G",
      label: g ? `GCash •••• ${g.last4}` : "GCash",
    },
    {
      key: "paymaya",
      method: "paymaya",
      name: "Maya",
      sub: m ? `•••• ${m.last4}` : "Link account",
      color: C.go,
      letter: "M",
      label: m ? `Maya •••• ${m.last4}` : "Maya",
    },
    {
      key: "card",
      method: "card",
      name: "Card",
      sub: c ? `${c.brand ?? "Card"} •••• ${c.last4}` : "Add a card",
      color: C.night,
      letter: c?.brand?.[0] ?? "V",
      label: c ? `${c.brand ?? "Card"} •••• ${c.last4}` : "Card",
      add: !c,
    },
    {
      key: "cash",
      method: "cash",
      name: "Cash after service",
      sub: "Pay your pro directly",
      color: C.amber,
      letter: "₱",
      label: "Cash after service",
    },
  ];
  useEffect(() => {
    if (!draft.methodLabel && wallet.data) {
      const def = methods.find((x) => x.isDefault);
      const o = options.find((x) => x.key === def?.type) ?? options[0]!;
      update((d) => d.setMethod(o.method, o.label));
    }
  }, [wallet.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen>
      <Steps step={3} fallback="/book/schedule" />
      <H s={32}>How will you pay?</H>
      <T s={14} lh={1.5} mut>
        You're only charged after you confirm the job is done.
      </T>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {options.map((o) => {
          const on = draft.method === o.method;
          return (
            <Tap
              key={o.key}
              role="radio"
              a11y={o.name}
              onPress={() => {
                if (o.add) {
                  router.push("/add-payment");
                  return;
                }
                update((d) => d.setMethod(o.method, o.label));
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderRadius: 20,
                borderWidth: 2,
                borderColor: on ? C.night : C.line,
                backgroundColor: C.white,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: o.color,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <T w={800} c={C.white}>
                  {o.letter}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <T s={15} w={700}>
                  {o.name}
                </T>
                <T s={12} c={C.slate}>
                  {o.sub}
                </T>
              </View>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 999,
                  borderWidth: 2,
                  borderColor: C.night,
                  backgroundColor: C.white,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {on && (
                  <View
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: C.night,
                    }}
                  />
                )}
              </View>
            </Tap>
          );
        })}
      </View>
      <Tap
        onPress={() => router.push("/promos")}
        style={{
          flexDirection: "row",
          gap: 10,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 18,
          backgroundColor: C.white,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: C.blue,
          alignItems: "center",
        }}
      >
        <Icon name="gift" size={20} color={C.blue} />
        <T
          s={14}
          w={700}
          flex
          style={{ minHeight: 44, textAlignVertical: "center", paddingTop: 12 }}
        >
          {draft.promoCode ? "Promo code" : "Add promo code"}
        </T>
        {draft.promoCode ? (
          <T s={14} w={800} c={C.blue}>
            {draft.promoCode}
          </T>
        ) : null}
      </Tap>
      <Btn
        title="Review booking"
        style={{ marginTop: "auto" }}
        onPress={() => router.push("/book/review")}
      />
    </Screen>
  );
}
