import { useEffect, useState } from "react";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from "@tanstack/react-query";
import { AppState, Platform } from "react-native";
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { ThemeScope } from "@/providers/ThemeProvider";
import { useNotificationRouting } from "@/lib/push";
import { BootSplash } from "@/components/BootSplash";

void SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: 1 } },
});
// Refetch when the app returns to the foreground.
AppState.addEventListener("change", (s) => {
  if (Platform.OS !== "web") focusManager.setFocused(s === "active");
});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{fontsLoaded ? <RootNavigator /> : null}</AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { stage, profile } = useAuth();
  // Hand over from the native splash to the animated one right away; keep it up for a minimum beat so it reads as intentional.
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    void SplashScreen.hideAsync();
    const t = setTimeout(() => setMinDone(true), 1800);
    return () => clearTimeout(t);
  }, []);
  useNotificationRouting();
  const ready = stage === "ready";
  const mode = profile?.activeMode ?? "customer";
  // When the sign-in state changes, land on that state's home screen. Without this the navigator can keep an
  // always-available screen (e.g. Terms & Privacy) as the focused route after the login screen is removed.
  useEffect(() => {
    const target =
      stage === "signed_out" ? "/"
      : stage === "verify_device" ? "/verify-device"
      : stage === "onboarding" ? "/onboarding"
      : stage === "mfa" ? "/mfa"
      : stage === "error" ? "/auth-error"
      : stage === "ready" ? (mode === "pro" ? "/pro" : "/")
      : null;
    if (!target || !minDone) return;
    const t = setTimeout(() => {
      try { router.replace(target); } catch { /* navigator not mounted yet */ }
    }, 0);
    return () => clearTimeout(t);
  }, [stage, minDone]); // eslint-disable-line react-hooks/exhaustive-deps
  if (stage === "loading" || !minDone) return <BootSplash />;
  return (
    <ThemeScope mode={ready ? mode : "customer"}>
      <StatusBar style={ready && mode === "pro" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={stage === "signed_out"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={stage === "mfa"}>
          <Stack.Screen name="mfa" />
        </Stack.Protected>
        <Stack.Protected guard={stage === "verify_device"}>
          <Stack.Screen name="verify-device" />
        </Stack.Protected>
        <Stack.Protected guard={stage === "onboarding"}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={stage === "error"}>
          <Stack.Screen name="auth-error" />
        </Stack.Protected>
        <Stack.Protected guard={ready && mode === "customer"}>
          <Stack.Screen name="(customer)" />
        </Stack.Protected>
        <Stack.Protected guard={ready && mode === "pro"}>
          <Stack.Screen name="pro" />
        </Stack.Protected>
        <Stack.Protected guard={ready}>
          <Stack.Screen name="security" />
        </Stack.Protected>
        <Stack.Screen name="legal" />
        <Stack.Screen name="no-coverage" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="payment/[result]" />
      </Stack>
    </ThemeScope>
  );
}
