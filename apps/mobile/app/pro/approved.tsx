import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/providers/AuthProvider";
import { IconTile, PButton, PCard, PMut, PScreen, PText } from "@/components/pro";
import { palette } from "@/theme";

const approvedSeenKey = (userId: string) => `bf.pro.approved.seen.${userId}`;

/** P1e · You’re verified (design: BF-T-Approved). Shown once after approval. */
export default function Approved() {
  const { profile } = useAuth();
  useEffect(() => { if (profile) void AsyncStorage.setItem(approvedSeenKey(profile.id), "1"); }, [profile]);
  const rows = [
    { icon: "map-outline" as const, t: "Choose your work areas", d: "Where you want to get jobs", go: "/pro/areas" },
    { icon: "wallet-outline" as const, t: "Check your payout method", d: "Where we send your earnings", go: "/pro/payout" },
    { icon: "pricetags-outline" as const, t: "Review your rates", d: "Your price for each service", go: "/pro/rates" },
  ];
  return (
    <PScreen footer={<PButton title="Go online" onPress={() => router.replace("/pro/home")} />}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 32 }}>
        <View style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: palette.volt, alignItems: "center", justifyContent: "center" }}><Ionicons name="shield-checkmark" size={48} color={palette.navy} /></View>
        <PText size={34} weight="display" style={{ textAlign: "center" }}>You’re verified</PText>
        <PMut size={15} style={{ textAlign: "center", maxWidth: 320 }}>Welcome to BLUFORCE Pro. Finish setting up to start getting job requests.</PMut>
      </View>
      <PCard style={{ paddingHorizontal: 16 }}>
        {rows.map((r, i) => (
          <Pressable key={r.t} accessibilityRole="button" onPress={() => router.push(r.go as never)} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderColor: palette.navy3 }}>
            <IconTile icon={r.icon} size={40} />
            <View style={{ flex: 1 }}><PText weight="bold">{r.t}</PText><PMut size={12}>{r.d}</PMut></View>
            <Ionicons name="chevron-forward" size={18} color={palette.proMut} />
          </Pressable>
        ))}
      </PCard>
    </PScreen>
  );
}
