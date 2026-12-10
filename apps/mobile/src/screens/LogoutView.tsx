import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/providers/AuthProvider";
import { Btn, T } from "@/design/kit";
import { C } from "@/design/tokens";

/** I4b · Log out (customer card) and P7l · Log out (pro, with "Go offline instead"). */
export function LogoutView({ side, onOffline }: { side: "customer" | "pro"; onOffline?: () => Promise<void> }) {
  const { signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<string | null>(null);
  const dark = side === "pro";
  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityLabel="Close" onPress={() => router.back()} style={{ flex: 1, backgroundColor: dark ? "rgba(4,8,22,.7)" : "rgba(10,17,40,.55)" }} />
      <View accessibilityLabel="Log out" style={{ position: "absolute", left: 20, right: 20, bottom: Math.max(28, insets.bottom + 12), backgroundColor: dark ? C.p1 : C.white, borderWidth: dark ? 1 : 0, borderColor: C.p3, borderRadius: 28, paddingTop: 24, paddingHorizontal: 20, paddingBottom: 20, gap: 14 }}>
        <T d s={26} lh={1.1} c={dark ? C.white : C.night}>{dark ? "Log out of BLUFORCE Pro?" : "Log out of BLUFORCE?"}</T>
        <T s={14} lh={1.5} c={dark ? C.pm : C.slate}>{dark ? "You’ll stop receiving job requests. Jobs already assigned to you stay yours." : "You can sign back in anytime with your mobile number. Your bookings stay safe."}</T>
        <Btn kind={dark ? "red" : "dark"} title="Log out" loading={busy === "out"} onPress={async () => { setBusy("out"); await signOut(); }} />
        {onOffline && <Btn kind="pline" title="Go offline instead" loading={busy === "off"} onPress={async () => { setBusy("off"); await onOffline(); router.back(); }} />}
        <Btn kind={dark ? "pline" : "line"} title="Stay signed in" onPress={() => router.back()} />
      </View>
    </View>
  );
}
