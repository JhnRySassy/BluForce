import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/providers/AuthProvider";
import { welcomeSkippedKey } from "@/lib/proFlags";
import { ProWelcomeView } from "@/components/ProWelcomeView";

/** P0 · Welcome to BLUFORCE Pro (BF-T-Welcome) — for accounts that registered as a pro. */
export default function Welcome() {
  const { profile } = useAuth();
  // "Not now" lands on Pro home (P2), locked until verified (the toggle explains why). Customer mode stays one tap away.
  const notNow = () => { if (profile) void AsyncStorage.setItem(welcomeSkippedKey(profile.id), "1"); router.replace("/pro/home"); };
  return <ProWelcomeView onStart={() => router.push("/pro/verify")} onNotNow={notNow} />;
}
