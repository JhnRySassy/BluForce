import { Stack } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
import { useAuth } from "@/providers/AuthProvider";
import { palette } from "@/theme";

/**
 * Pro mode. Until an admin approves the application the pro sees only the
 * verification flow (P0 Welcome → P1 checklist → Pending); after approval, the work tabs.
 */
export const unstable_settings = { initialRouteName: "index" };

export default function ProLayout() {
  const { profile } = useAuth();
  const s = profile?.proStatus ?? "draft";
  const working = s === "approved" || s === "suspended";
  return (
    <ThemeScope mode="pro">
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.navy } }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!working}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="verify" />
          <Stack.Screen name="id" />
          <Stack.Screen name="nbi" />
          <Stack.Screen name="skills" />
          <Stack.Screen name="orientation" />
          <Stack.Screen name="quiz" />
        </Stack.Protected>
        <Stack.Protected guard={working}>
          <Stack.Screen name="approved" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="job/[id]" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="areas" />
        </Stack.Protected>
        <Stack.Screen name="rates" />
        <Stack.Screen name="payout" />
      </Stack>
    </ThemeScope>
  );
}
