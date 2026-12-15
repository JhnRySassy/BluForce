import { useEffect, useRef } from "react";
import { Animated, Easing, View, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import { LogoMark } from "@/components/Logo";
import { fonts } from "@/theme";
import { C } from "@/design/tokens";

/** Launch loading screen, shown before A1: logo pops in, wordmark rises, a volt bar sweeps, glow breathes. */
export function BootSplash() {
  const { width } = useWindowDimensions();
  const logo = useRef(new Animated.Value(0)).current;
  const word = useRef(new Animated.Value(0)).current;
  const tag = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const d = true;
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 6, tension: 70, useNativeDriver: d }),
      Animated.timing(word, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: d }),
      Animated.timing(tag, { toValue: 1, duration: 380, useNativeDriver: d }),
    ]).start();
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.cubic), useNativeDriver: d }));
    const breathe = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: d }),
      Animated.timing(glow, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: d }),
    ]));
    loop.start(); breathe.start();
    return () => { loop.stop(); breathe.stop(); };
  }, [logo, word, tag, sweep, glow]);

  const track = 120;
  const rise = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] });

  return (
    <View style={{ flex: 1, backgroundColor: C.night, alignItems: "center", justifyContent: "center" }} accessibilityRole="progressbar" accessibilityLabel="Loading BLUFORCE">
      <StatusBar style="light" />
      <Animated.View pointerEvents="none" style={{
        position: "absolute", width: width * 1.1, height: width * 1.1, borderRadius: width, backgroundColor: "#1A2E94",
        opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.4] }),
        transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.05] }) }],
      }} />
      <Animated.View style={{ opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }, { rotate: logo.interpolate({ inputRange: [0, 1], outputRange: ["-12deg", "0deg"] }) }] }}>
        <LogoMark size={92} />
      </Animated.View>
      <Animated.Text style={[{ marginTop: 26, fontFamily: fonts.display, fontSize: 44, lineHeight: 44, letterSpacing: -1.3, color: C.white }, rise(word)]}>
        BLU<Animated.Text style={{ color: "#5C74FF" }}>FORCE</Animated.Text>
      </Animated.Text>
      <Animated.Text style={[{ marginTop: 10, fontFamily: fonts.display, fontSize: 16, color: C.sub }, rise(tag)]}>
        Skilled hands, on demand.
      </Animated.Text>
      <View style={{ position: "absolute", bottom: 72, width: track, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
        <Animated.View style={{
          width: 48, height: 4, borderRadius: 2, backgroundColor: C.volt,
          transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-48, track] }) }],
        }} />
      </View>
    </View>
  );
}
