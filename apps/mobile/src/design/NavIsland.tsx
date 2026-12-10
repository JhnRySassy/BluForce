import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import type { BottomTabBarProps } from "expo-router/tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "./tokens";
import { Icon, type IconName } from "./Icon";
import { T } from "./kit";

export interface NavItem { route: string; label: string; icon: IconName }

/**
 * The floating nav island from the design: 70px pill, 16px from the edges, 18px from the bottom,
 * a Volt orb in the middle (Smart search for customers, job requests for pros) and Volt for the active tab.
 */
export function NavIsland({ state, navigateToTab, items, orb, pro }: BottomTabBarProps & { items: NavItem[]; orb: { href: Href; icon: IconName; label: string; badge?: boolean }; pro?: boolean }) {
  const insets = useSafeAreaInsets();
  const active = state.routes[state.index]?.name;
  const keyOf = (name: string) => state.routes.find((r) => r.name === name)?.key;
  const left = items.slice(0, 2), right = items.slice(2);
  const tab = (it: NavItem) => {
    const on = active === it.route;
    return (
      <Pressable key={it.route} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={it.label}
        onPress={() => { const k = keyOf(it.route); if (!on && k) navigateToTab(k); }}
        style={{ minWidth: 52, minHeight: 52, alignItems: "center", justifyContent: "center", gap: 3 }}>
        <Icon name={it.icon} size={22} color={on ? C.volt : C.pm} />
        <T s={10} w={700} c={on ? C.volt : C.pm}>{it.label}</T>
      </Pressable>
    );
  };
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 16, right: 16, bottom: Math.max(18, insets.bottom), height: 70 }}>
      <View style={{
        flex: 1, borderRadius: 999, backgroundColor: pro ? C.pNav : C.night, borderWidth: pro ? 1 : 0, borderColor: C.p3, flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 10,
        shadowColor: C.night, shadowOpacity: 0.55, shadowRadius: 20, shadowOffset: { width: 0, height: 20 }, elevation: 14,
      }}>
        {left.map(tab)}
        <Orb href={orb.href} icon={orb.icon} label={orb.label} ring={pro ? C.night : C.chalk} badge={orb.badge} />
        {right.map(tab)}
      </View>
    </View>
  );
}

function Orb({ href, icon, label, ring, badge }: { href: Href; icon: IconName; label: string; ring: string; badge?: boolean }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 14_000, easing: Easing.linear, useNativeDriver: true }));
    a.start(); return () => a.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return (
    <View style={{ width: 80, height: 80, marginTop: -30, alignItems: "center", justifyContent: "center" }}>
      <Animated.View pointerEvents="none" style={{ position: "absolute", width: 92, height: 92, borderRadius: 999, borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(215,255,58,.55)", transform: [{ rotate }] }} />
      <View style={{ position: "absolute", width: 80, height: 80, borderRadius: 999, backgroundColor: ring }} />
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => router.push(href)}
        style={({ pressed }) => ({
          width: 68, height: 68, borderRadius: 999, backgroundColor: C.volt, alignItems: "center", justifyContent: "center", transform: [{ scale: pressed ? 0.96 : 1 }],
          shadowColor: "#2F4BFF", shadowOpacity: 0.6, shadowRadius: 14, shadowOffset: { width: 0, height: 14 }, elevation: 10,
        })}>
        <Icon name={icon} size={28} color={C.night} width={2.6} />
        {badge && <View style={{ position: "absolute", top: 10, right: 12, width: 12, height: 12, borderRadius: 999, backgroundColor: C.stop, borderWidth: 2, borderColor: C.volt }} />}
      </Pressable>
    </View>
  );
}
