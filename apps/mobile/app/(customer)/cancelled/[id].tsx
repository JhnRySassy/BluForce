import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useBooking } from "@/hooks/useBooking";
import { ReceiptDocument } from "@/lib/receipt";
import { firstName, pesoWhole, whenShort } from "@/lib/format";
import { Btn, Card, H, Row, Screen, T } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I17 · Booking cancelled (BF-Cancelled) */
export default function Cancelled() {
  const { id, fee } = useLocalSearchParams<{ id: string; fee?: string }>();
  const b = useBooking(id);
  const x = b.data;
  const cents = Number(fee ?? 0);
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
            backgroundColor: C.infoBg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="check" size={44} color={C.blue} />
        </View>
        <H s={30} lh={1.08} center>
          Booking cancelled
        </H>
        <T s={15} lh={1.55} c={C.slate} center style={{ maxWidth: 300 }}>
          {x?.pro ? `${firstName(x.pro.fullName)} has been told. ` : ""}We’ve
          saved your details in case you want to book again.
        </T>
      </View>
      {x && (
        <Card style={{ padding: 16, gap: 10 }}>
          <Row>
            <T s={14}>Booking</T>
            <T s={14}>#{x.code}</T>
          </Row>
          <Row>
            <T s={14}>Service</T>
            <T s={14}>
              {x.service.name}
              {x.quantity > 1 ? ` × ${x.quantity}` : ""}
            </T>
          </Row>
          <Row>
            <T s={14}>Was scheduled</T>
            <T s={14}>{whenShort(x.scheduledAt)}</T>
          </Row>
          <View style={{ height: 1, backgroundColor: C.muteBg }} />
          <Row>
            <T s={14} w={800}>
              Cancellation fee
            </T>
            <T s={14} w={800}>
              {pesoWhole(cents)}
            </T>
          </Row>
          <T s={12} c={C.slate}>
            {cents > 0
              ? `Charged to ${ReceiptDocument.methodLabel(x.paymentMethod)}. `
              : "Any payment is refunded to your original method. "}
            Cancelling before a pro accepts is always free.
          </T>
        </Card>
      )}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn
          title="Book again"
          onPress={() => router.replace(x ? `/service/${x.service.id}` : "/")}
        />
        <Btn
          kind="line"
          title="View my bookings"
          onPress={() => router.replace("/bookings")}
        />
      </View>
    </Screen>
  );
}
