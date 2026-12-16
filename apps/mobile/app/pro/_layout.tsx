import { Stack } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
import { useAuth } from "@/providers/AuthProvider";
import { C } from "@/design/tokens";

/**
 * BLUFORCE Pro (dark). Until an admin approves the application the pro sees only
 * P0 Welcome → P1 checklist (ID, NBI, skills, payout, orientation, quiz) → Pending / Fix;
 * after approval the work tabs (P2 Home, Jobs, Earnings, Me) and everything they open.
 */
export const unstable_settings = { initialRouteName: "index" };
const modal = { presentation: "transparentModal" as const, animation: "fade" as const };

export default function ProLayout() {
  const { profile } = useAuth();
  const s = profile?.proStatus ?? "draft";
  const working = s === "approved" || s === "suspended";
  return (
    <ThemeScope mode="pro">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.night } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(tabs)" />
        <Stack.Protected guard={!working}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="pending" />
          <Stack.Screen name="rejected" />
          <Stack.Screen name="id" />
          <Stack.Screen name="nbi" />
          <Stack.Screen name="skills" />
          <Stack.Screen name="orientation" />
          <Stack.Screen name="quiz" />
        </Stack.Protected>
        <Stack.Protected guard={working}>
          <Stack.Screen name="approved" />
          <Stack.Screen name="request" options={{ animation: "slide_from_bottom", gestureEnabled: false }} />
          <Stack.Screen name="call/[id]" options={modal} />
        </Stack.Protected>
        {/* Any pro can log out, including one who isn't verified yet. It must never be behind the `working` guard. */}
        <Stack.Screen name="logout" options={modal} />
        <Stack.Screen name="payout" />
        <Stack.Screen name="help" />
      </Stack>
    </ThemeScope>
  );
}
