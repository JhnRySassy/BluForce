import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useBooking } from "@/hooks/useBooking";
import { firstName, whenShort } from "@/lib/format";
import { Btn, Card, H, Row, Screen, T } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I18 · Reschedule sent (BF-Rescheduled) */
export default function Rescheduled() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const b = useBooking(id);
  const x = b.data;
  const pro = firstName(x?.pro?.fullName) || "Your pro";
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
          <Icon
            name="calendar"
            d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"
            size={44}
            color={C.blue}
          />
        </View>
        <H s={30} lh={1.08} center>
          New time requested
        </H>
        <T s={15} lh={1.55} c={C.slate} center style={{ maxWidth: 300 }}>
          {pro} needs to confirm. We’ll notify you as soon as they do.
        </T>
      </View>
      {x && (
        <Card style={{ padding: 16, gap: 12 }}>
          <Row>
            <T s={14} mut>
              Before
            </T>
            <T
              s={14}
              c={C.slate}
              style={{ textDecorationLine: "line-through" }}
            >
              {whenShort(x.scheduledAt)}
            </T>
          </Row>
          <Row>
            <T s={14} mut>
              New
            </T>
            <T s={16} w={700}>
              {whenShort(x.reschedule?.proposedAt)}
            </T>
          </Row>
          <View style={{ height: 1, backgroundColor: C.muteBg }} />
          <T s={13} lh={1.5} c={C.slate}>
            If they can’t make it, we’ll rematch you with another verified pro
            at no extra cost.
          </T>
        </Card>
      )}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn
          title="View booking"
          onPress={() => router.replace(`/booking/${id}`)}
        />
        <Btn
          kind="line"
          title="Back to home"
          onPress={() => router.replace("/")}
        />
      </View>
    </Screen>
  );
}
