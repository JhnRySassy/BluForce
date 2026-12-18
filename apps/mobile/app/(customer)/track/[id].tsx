import { useEffect } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBooking } from "@/hooks/useBooking";
import { customerRouteFor } from "@/booking/routes";
import { initialsOf } from "@/design/kit";
import { km, shortName, time } from "@/lib/format";
import {
  Avatar,
  Circle,
  Loading,
  Row,
  Screen,
  T,
  Tap,
  goBack,
} from "@/design/kit";
import { MapArt } from "@/design/MapArt";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const STEPS = ["Accepted", "Prepping", "En route", "Arrived"];

/** H1 · Live tracking (BF-Tracking) */
export default function Tracking() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const b = useBooking(id, 30_000);
  const s = b.data?.status;
  useEffect(() => {
    if (
      s &&
      !["ACCEPTED", "EN_ROUTE", "ARRIVED", "RESCHEDULE_REQUESTED"].includes(s)
    )
      router.replace(customerRouteFor({ id, status: s }));
  }, [s, id]);
  if (!b.data) return <Loading />;
  const x = b.data;
  const pro = x.pro;
  const step = s === "ARRIVED" ? 3 : s === "EN_ROUTE" ? 2 : 1;
  const eta = x.tracking
    ? new Date(Date.now() + x.tracking.etaMinutes * 60_000).toISOString()
    : x.scheduledAt;
  const head =
    s === "ARRIVED"
      ? "Your pro is here"
      : s === "EN_ROUTE"
        ? eta
          ? `Arriving ${time(eta)}`
          : "On the way"
        : x.scheduledAt
          ? `Starts ${time(x.scheduledAt)}`
          : "Getting ready";
  const label =
    s === "ARRIVED"
      ? "● ARRIVED"
      : s === "EN_ROUTE"
        ? "● ON THE WAY"
        : "● CONFIRMED";
  return (
    <Screen pad={0} gap={0} edges={["left", "right"]} bg={C.white}>
      <View style={{ height: 470, overflow: "hidden" }}>
        <MapArt height={520} variant="tracking" />
        <Svg
          width="100%"
          height={470}
          viewBox="0 0 390 470"
          style={{ position: "absolute" }}
          preserveAspectRatio="xMidYMid slice"
        >
          <Path
            d="M110 460 L120 300 Q125 250 180 240 L280 225 L290 120"
            stroke={C.blue}
            strokeWidth={6}
            fill="none"
            strokeLinecap="round"
            strokeDasharray="1 12"
          />
        </Svg>
        <View
          style={{
            position: "absolute",
            left: 20,
            right: 20,
            top: 20 + insets.top,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Circle onPress={() => goBack("/")} />
          <View style={{ flex: 1 }} />
          <Tap
            a11y="Get help"
            onPress={() =>
              router.push({ pathname: "/safety", params: { booking: id } })
            }
            style={{
              height: 44,
              paddingHorizontal: 14,
              borderRadius: 999,
              backgroundColor: C.white,
              borderWidth: 1,
              borderColor: C.line,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Icon name="shield" size={18} color={C.night} />
            <T s={13} w={800}>
              Safety
            </T>
          </Tap>
        </View>
        <View
          style={{
            position: "absolute",
            left: 272,
            top: 98,
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: C.night,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            shadowColor: "#2F4BFF",
            shadowOpacity: 0.2,
            shadowRadius: 8,
          }}
        >
          <Icon name="home" size={20} color={C.volt} />
        </View>
        {s !== "ARRIVED" && x.tracking && (
          <View
            style={{
              position: "absolute",
              left: 120,
              top: 176,
              paddingVertical: 6,
              paddingHorizontal: 10,
              borderRadius: 10,
              backgroundColor: C.night,
            }}
          >
            <T s={12} w={800} c={C.white}>
              {x.tracking.etaMinutes} min · {km(x.tracking.distanceKm)}
            </T>
          </View>
        )}
        <View
          style={{
            position: "absolute",
            left: s === "ARRIVED" ? 266 : 160,
            top: s === "ARRIVED" ? 92 : 218,
            width: 48,
            height: 48,
            borderRadius: 999,
            backgroundColor: C.blue,
            borderWidth: 4,
            borderColor: C.white,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: C.night,
            shadowOpacity: 0.5,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 10 },
          }}
        >
          <T s={13} w={800} c={C.white}>
            {initialsOf(pro?.fullName)}
          </T>
        </View>
      </View>
      <View
        style={{
          marginTop: -32,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          backgroundColor: C.white,
          paddingTop: 22,
          paddingHorizontal: 20,
          paddingBottom: 28,
          gap: 16,
          flexGrow: 1,
        }}
      >
        <View
          style={{
            alignSelf: "center",
            width: 40,
            height: 5,
            borderRadius: 999,
            backgroundColor: C.line2,
            marginTop: -8,
          }}
        />
        <View>
          <T s={11} w={800} ls={0.12} c={C.blue}>
            {label}
          </T>
          <T d s={28}>
            {head}
          </T>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {STEPS.map((_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 999,
                backgroundColor:
                  i < step ? C.night : i === step ? C.blue : C.starOff,
                overflow: "hidden",
              }}
            >
              {i === step && (
                <View
                  style={{
                    width: "40%",
                    height: "100%",
                    backgroundColor: C.starOff,
                    alignSelf: "flex-end",
                  }}
                />
              )}
            </View>
          ))}
        </View>
        <Row>
          {STEPS.map((n, i) => (
            <T
              key={n}
              s={11}
              w={700}
              c={i === step ? C.blue : i > step ? C.slate : C.night}
            >
              {n}
            </T>
          ))}
        </Row>
        {pro && (
          <View
            style={{
              flexDirection: "row",
              gap: 12,
              alignItems: "center",
              padding: 14,
              borderRadius: 20,
              backgroundColor: C.chalk,
            }}
          >
            <Avatar
              name={pro.fullName}
              uri={pro.avatarUrl}
              size={52}
              radius={18}
              bg={C.infoBg}
              fs={16}
            />
            <View style={{ flex: 1 }}>
              <T w={700}>{shortName(pro.fullName)}</T>
              <T s={12} mut>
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
              bg={C.night}
              fg={C.volt}
              border={C.night}
              onPress={() => router.push(`/call/${id}`)}
            />
          </View>
        )}
        <View
          style={{
            padding: 16,
            borderRadius: 20,
            backgroundColor: s === "ARRIVED" ? C.volt : C.chalk,
            alignItems: "center",
            gap: 4,
          }}
        >
          <T s={12} w={800} c={C.night}>
            {s === "ARRIVED"
              ? "Tell your pro this code to start the job"
              : "Your start code · share it only when your pro arrives"}
          </T>
          <T d s={36} w={700} ls={8} c={C.night} a11y={`Start code ${x.startCode ?? ""}`}>
            {x.startCode?.split("").join(" ")}
          </T>
        </View>
        <Tap onPress={() => router.push(`/booking/${id}`)}>
          <T s={13} w={800} c={C.blue} center>
            Booking details
          </T>
        </Tap>
        {s !== "ARRIVED" && (
          <Tap onPress={() => router.push(`/cancel/${id}`)}>
            <T s={13} w={800} c={C.red} center>
              Cancel booking
            </T>
          </Tap>
        )}
      </View>
    </Screen>
  );
}
