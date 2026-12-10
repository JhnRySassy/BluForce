import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/providers/AuthProvider";
import { pro } from "@/services";
import { Btn, Card, Screen, T } from "@/design/kit";
import { Disc, Ln } from "@/design/pro";
import { C } from "@/design/tokens";
import { approvedSeenKey } from "@/lib/proFlags";

/** P1e · You’re verified (BF-T-Approved). Shown once after approval. */
export default function Approved() {
  const { profile } = useAuth();
  useEffect(() => { if (profile) void AsyncStorage.setItem(approvedSeenKey(profile.id), "1"); }, [profile]);
  const goOnline = async () => { try { await pro.setStatus(true); } catch { /* Home shows the toggle */ } router.replace("/pro/home"); };
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8, paddingBottom: 6 }}>
        <Disc icon="checkCircle" bg={C.volt} fg={C.night} />
        <T d s={30} lh={1.08} center>You’re verified</T>
        <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>Welcome to BLUFORCE Pro. Finish setting up to start getting job requests.</T>
      </View>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        <Ln icon="calendar" title="Set your hours" sub="Choose the days and times you’re free" onPress={() => router.push("/pro/availability")} />
        <Ln icon="cash" title="Add your payout method" sub="Where we send your earnings" onPress={() => router.push("/pro/payout")} />
        <Ln icon="book" title="Read the Pro standards" sub="What customers expect from you" onPress={() => router.push("/pro/standards")} last />
      </Card>
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Go online" onPress={goOnline} /></View>
    </Screen>
  );
}
