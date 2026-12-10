import { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bookings } from "@/services";
import { errorMessage } from "@/lib/api";
import { firstName } from "@/lib/format";
import { Avatar, Btn, ErrorNote, T } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** H6 · Call your pro / P4e · Call customer — a bottom sheet over the previous screen. Calls go through BLUFORCE. */
export function CallSheetView({ bookingId, name, sub, side }: { bookingId: string; name: string | null | undefined; sub?: string | null; side: "customer" | "pro" }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const dark = side === "pro";
  const first = firstName(name) || (dark ? "customer" : "your pro");
  async function call() {
    setBusy(true); setErr(null);
    try { const t = await bookings.call(bookingId); await Linking.openURL(`tel:${t.dial}`); router.back(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <View style={{ flex: 1 }}>
      <Pressable accessibilityLabel="Close" onPress={() => router.back()} style={{ flex: 1, backgroundColor: dark ? "rgba(4,8,22,.7)" : "rgba(10,17,40,.55)" }} />
      <View accessibilityRole="none" accessibilityLabel={`Call ${first}?`} style={{ backgroundColor: dark ? C.p1 : C.white, borderTopWidth: dark ? 1 : 0, borderTopColor: C.p3, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 12, paddingHorizontal: 20, paddingBottom: Math.max(28, insets.bottom + 12), gap: 14 }}>
        <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: 99, backgroundColor: dark ? "#3A4670" : C.line2 }} />
        {dark ? <>
          <T d s={26} lh={1.1} c={C.white}>Call {first}?</T>
          <T s={14} lh={1.5} c={C.pm}>Calls go through BLUFORCE. Your number and theirs stay private.</T>
        </> : <>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <View style={{ borderWidth: 2, borderColor: C.blue, borderRadius: 99 }}><Avatar name={name} size={48} radius={99} bg={C.infoBg} fg={C.blue} /></View>
            <View><T d s={22}>Call {first}?</T>{sub ? <T s={13} mut>{sub}</T> : null}</View>
          </View>
          <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", padding: 14, borderRadius: 16, backgroundColor: C.chalk }}>
            <Icon name="lock" size={20} color={C.slate} />
            <T s={13} lh={1.5} c={C.slate} flex>Calls go through BLUFORCE. Your number and theirs stay private.</T>
          </View>
        </>}
        {err && <ErrorNote message={err} />}
        <Btn kind={dark ? "volt" : "dark"} title="Call now" icon="phone" loading={busy} onPress={call} />
        <Btn kind={dark ? "pline" : "line"} title="Cancel" onPress={() => router.back()} />
      </View>
    </View>
  );
}
