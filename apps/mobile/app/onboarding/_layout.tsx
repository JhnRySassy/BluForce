import { Stack } from "expo-router";
import { OnboardingProvider } from "@/providers/OnboardingContext";
import { signupIntent } from "@/lib/intent";

export default function OnboardingLayout() {
  return (
    <OnboardingProvider initialPro={signupIntent.pro}>
      <Stack screenOptions={{ headerShown: false }} />
    </OnboardingProvider>
  );
}
