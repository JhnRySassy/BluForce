import { useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import { router } from "expo-router";
import { Btn, Lbl, Row, Screen, T } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const SLIDES = [
  {
    k: "Book in 60 seconds",
    t: "Tap the search orb, say what's broken, pick a time. Done.",
    c: C.blue,
  },
  {
    k: "Verified pros only",
    t: "Every pro passes ID, skills and background checks before their first job.",
    c: C.night,
  },
  {
    k: "Fixed price, tracked live",
    t: "See the price before you book and watch your pro arrive on the map.",
    c: C.go,
  },
] as const;

/** A2 · Onboarding (BF-Onboarding) */
export default function Onboarding() {
  const [i, setI] = useState(0);
  const s = SLIDES[i]!;
  const bg = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(bg, {
      toValue: i,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [i, bg]);
  const last = i === SLIDES.length - 1;
  return (
    <Screen pad={[20, 24, 32]}>
      <Row>
        <Lbl>BLUFORCE</Lbl>
        <T s={14} w={800} c={C.blue} onPress={() => router.push("/sign-in")}>
          Skip
        </T>
      </Row>
      <Animated.View
        style={{
          height: 420,
          borderRadius: 36,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bg.interpolate({
            inputRange: [0, 1, 2],
            outputRange: SLIDES.map((x) => x.c),
          }),
        }}
      >
        <View
          style={{
            width: 220,
            padding: 18,
            borderRadius: 26,
            backgroundColor: C.white,
            gap: 10,
            shadowColor: "#000",
            shadowOpacity: 0.45,
            shadowRadius: 25,
            shadowOffset: { width: 0, height: 30 },
            elevation: 16,
          }}
        >
          <Row>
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
              <Icon name="aircon" size={22} color={C.blue} />
            </View>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: C.okBg,
              }}
            >
              <T s={11} w={800} c={C.ok}>
                ON THE WAY
              </T>
            </View>
          </Row>
          <T s={15} w={700}>
            Aircon cleaning
          </T>
          <T s={12} mut>
            Mark Anthony R. · 8 min away
          </T>
          <View
            style={{
              height: 6,
              borderRadius: 999,
              backgroundColor: C.muteBg,
              overflow: "hidden",
            }}
          >
            <View
              style={{ width: "64%", height: "100%", backgroundColor: C.blue }}
            />
          </View>
        </View>
      </Animated.View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {SLIDES.map((_, j) => (
          <View
            key={j}
            style={{
              height: 8,
              width: j === i ? 28 : 8,
              borderRadius: 999,
              backgroundColor: j === i ? C.night : "#C9CDBF",
            }}
          />
        ))}
      </View>
      <T d s={36} lh={1.02}>
        {s.k}
      </T>
      <T s={16} lh={1.55} c={C.mute}>
        {s.t}
      </T>
      <View style={{ marginTop: "auto" }}>
        {last ? (
          <Btn
            title="Continue with phone number"
            onPress={() => router.push("/sign-in")}
          />
        ) : (
          <Btn
            title="Next"
            iconRight="next"
            onPress={() => setI((x) => Math.min(SLIDES.length - 1, x + 1))}
          />
        )}
      </View>
    </Screen>
  );
}
