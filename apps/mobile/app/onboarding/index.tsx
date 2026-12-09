import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/providers/AuthProvider";
import { useOnboarding } from "@/providers/OnboardingContext";
import { Button, Header, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

/** A4b · Choose your role (design: BF-Role). Pick one or both. */
export default function Role() {
  const { signOut } = useAuth(); const { draft, set } = useOnboarding();
  const cards = [
    { key: "customer" as const, t: "I need a service", d: "Book verified pros for aircon, plumbing, electrical and more.", icon: "search" as const, chip: palette.blueSoft, chipFg: palette.blue },
    { key: "pro" as const, t: "I’m a technician", d: "Get jobs near you, set your own hours and cash out to GCash.", icon: "construct" as const, chip: palette.warnBg, chipFg: "#B26A00" },
  ];
  const hint = draft.pro ? (draft.customer ? "We’ll start with your customer profile. Finish Pro verification (ID, NBI and skills) any time from Me." : "Pros are verified with ID, NBI and skills before the first job.") : "Customers can book right away. No verification needed.";
  const any = draft.customer || draft.pro;
  return (
    <Screen bg={palette.cream} style={{ paddingTop: space(5), gap: space(5) }}>
      <Header onBack={() => signOut()} />
      <View style={{ gap: space(2) }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: -1 }}>How will you use BLUFORCE?</Text>
        <Text muted style={{ fontSize: 15 }}>Pick one or both. You can add the other anytime in Me.</Text>
      </View>
      <View style={{ gap: space(3) }}>
        {cards.map((c) => {
          const on = draft[c.key];
          return (
            <Pressable key={c.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => set({ [c.key]: !on })}
              style={{ backgroundColor: on ? palette.navy : palette.white, borderColor: on ? palette.navy : "#D5D8CC", borderWidth: 1.5, borderRadius: 24, padding: space(5), gap: space(4) }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: on ? palette.volt : c.chip, alignItems: "center", justifyContent: "center" }}><Ionicons name={c.icon} size={22} color={on ? palette.navy : c.chipFg} /></View>
                <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: on ? palette.volt : "#D5D8CC", backgroundColor: on ? palette.volt : "transparent", alignItems: "center", justifyContent: "center" }}>{on && <Ionicons name="checkmark" size={16} color={palette.navy} />}</View>
              </View>
              <View style={{ gap: 4 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 22, letterSpacing: -0.5, color: on ? palette.white : palette.navy }}>{c.t}</Text>
                <Text style={{ color: on ? "#C5CBDA" : palette.mut, fontSize: 14, lineHeight: 20, fontFamily: fonts.body }}>{c.d}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text variant="small" muted>{hint}</Text>
      <Button title={any ? "Continue" : "Pick at least one"} disabled={!any} onPress={() => router.push(draft.customer ? "/onboarding/permissions" : "/onboarding/setup")} />
    </Screen>
  );
}
