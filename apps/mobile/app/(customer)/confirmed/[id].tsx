import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBooking } from "@/hooks/useBooking";
import { addToCalendar } from "@/lib/calendar";
import { firstName, shortName, when } from "@/lib/format";
import {
  Avatar,
  Btn,
  Card,
  Circle,
  Loading,
  Row,
  Screen,
  T,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** G6 · Confirmed (BF-Confirmed) */
export default function Confirmed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const b = useBooking(id);
  if (!b.data) return <Loading />;
  const x = b.data;
  const pro = x.pro;
  return (
    <Screen edges={["left", "right"]} pad={[0, 20, 32]}>
      <View
        style={{
          marginHorizontal: -20,
          paddingTop: 60 + insets.top,
          paddingHorizontal: 24,
          paddingBottom: 40,
          backgroundColor: C.volt,
          gap: 14,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 22,
            backgroundColor: C.night,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="check" size={34} color={C.volt} />
        </View>
        <T d s={40} lh={1}>
          You're booked!
        </T>
        <T s={15} w={600}>
          {pro
            ? `${firstName(pro.fullName)} accepted your job.`
            : "We’re confirming your pro."}
        </T>
      </View>
      <Card style={{ padding: 18, gap: 14 }}>
        {pro && (
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Avatar
              name={pro.fullName}
              uri={pro.avatarUrl}
              size={52}
              radius={18}
              bg={C.infoBg}
              fs={16}
            />
            <View style={{ flex: 1 }}>
              <T w={700}>
                {shortName(pro.fullName)}{" "}
                <T w={700} c={C.blue}>
                  ✓
                </T>
              </T>
              <T s={13} mut>
                {pro.ratingAvg ? `★ ${pro.ratingAvg.toFixed(1)} · ` : ""}
                {x.proSpecialty ?? "Verified pro"}
              </T>
            </View>
            <Circle
              icon="chat"
              iconSize={20}
              a11y="Chat"
              onPress={() => router.push(`/chat/${id}`)}
            />
            <Circle
              icon="phoneZ"
              iconSize={20}
              a11y="Call"
              onPress={() => router.push(`/call/${id}`)}
            />
          </View>
        )}
        <Row>
          <T s={14} mut>
            Arrives
          </T>
          <T s={14} w={700}>
            {when(x.scheduledAt)}
          </T>
        </Row>
        <Row>
          <T s={14} mut>
            Booking ID
          </T>
          <T s={14} w={700}>
            #{x.code}
          </T>
        </Row>
      </Card>
      <View
        style={{
          flexDirection: "row",
          gap: 10,
          padding: 14,
          borderRadius: 18,
          backgroundColor: C.white,
          borderWidth: 1,
          borderColor: C.line,
        }}
      >
        <Icon name="bell" size={20} color={C.mute} />
        <T s={13} lh={1.5} c={C.mute} flex>
          We'll notify you when{" "}
          {pro ? firstName(pro.fullName) || "your pro" : "your pro"} is on the
          way. Your start code is{" "}
          <T s={13} w={700} ls={0.1}>
            {x.startCode?.split("").join(" ")}
          </T>
          : share it only when they arrive.
        </T>
      </View>
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn
          title="Track booking"
          onPress={() => router.replace(`/track/${id}`)}
        />
        <Btn
          kind="line"
          title="Add to calendar"
          icon="calendar"
          onPress={() =>
            void addToCalendar(
              `BLUFORCE · ${x.service.name}`,
              x.scheduledAt,
              120,
              `Booking #${x.code}. Start code ${x.startCode ?? ""}.`,
              `${x.address.line1}, ${x.address.city}`,
            )
          }
        />
      </View>
    </Screen>
  );
}
