import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useBooking } from "@/hooks/useBooking";
import { useDefaultAddress } from "@/hooks/useHome";
import { useBookingFlow } from "@/booking/BookingFlow";
import { BookingDraft } from "@/booking/BookingDraft";
import { Btn, Card, H, Screen, T } from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I16 · No pro available (BF-NoPro). The booking expired and was refunded; these options start a fresh request. */
export default function NoPro() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const b = useBooking(id);
  const { address } = useDefaultAddress();
  const { update } = useBookingFlow();
  const restart = (to: "/book/review" | "/book/schedule") => {
    if (!b.data) return;
    const d = BookingDraft.fromBooking(b.data, address?.id ?? null);
    update(() => d);
    router.replace(to);
  };
  const opts: [IconName, string, string, () => void][] = [
    [
      "search",
      "Widen the search",
      "Look for pros further away",
      () => restart("/book/review"),
    ],
    [
      "calendar",
      "Pick another time",
      "Pros are often free later today",
      () => restart("/book/schedule"),
    ],
    [
      "bell",
      "Notify me when a pro is free",
      "We’ll message you in your Inbox",
      () => router.replace("/inbox"),
    ],
  ];
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <View
        style={{
          alignItems: "center",
          gap: 14,
          paddingTop: 28,
          paddingHorizontal: 8,
          paddingBottom: 8,
        }}
      >
        <View
          style={{
            width: 96,
            height: 96,
            borderRadius: 99,
            backgroundColor: C.warnBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="clock" size={44} color={C.warn} />
        </View>
        <H s={30} lh={1.08} center>
          No pro accepted yet
        </H>
        <T s={15} lh={1.55} c={C.slate} center style={{ maxWidth: 300 }}>
          Nobody nearby could take this right now. Your payment was released,
          and you can request again in one tap.
        </T>
      </View>
      {opts.map(([ic, t, s, go]) => (
        <Card
          key={t}
          onPress={go}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 14,
            paddingHorizontal: 16,
            minHeight: 68,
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
            <Icon name={ic} size={22} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <T w={700}>{t}</T>
            <T s={13} mut>
              {s}
            </T>
          </View>
          <Icon name="next" size={18} color={C.night} />
        </Card>
      ))}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn title="Try again" onPress={() => restart("/book/review")} />
        <Btn
          kind="line"
          title="Cancel request"
          onPress={() => router.replace("/")}
        />
      </View>
    </Screen>
  );
}
