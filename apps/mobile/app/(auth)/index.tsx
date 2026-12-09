import { router } from "expo-router";
import { View } from "react-native";
import { Button, Screen, Text } from "@/components/ui";
import { LogoMark, Wordmark } from "@/components/Logo";
import { ThemeScope } from "@/providers/ThemeProvider";
import { fonts, palette, space } from "@/theme";

/** A1 · Splash (design: BF-Splash) */
export default function Splash() {
  return (
    <ThemeScope mode="pro">
      <Screen scroll={false} bg={palette.navy} style={{ paddingHorizontal: space(7), paddingVertical: space(10), justifyContent: "flex-end" }}>
        <View style={{ gap: space(5.5) }}>
          <LogoMark size={76} />
          <Wordmark size={56} />
          <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: "#C5CBDA", letterSpacing: -0.7 }}>Skilled hands,{"\n"}on demand.</Text>
        </View>
        <View style={{ gap: space(3), marginTop: space(10) }}>
          <Button kind="accent" title="Get started" onPress={() => router.push("/onboarding-intro")} />
          <Button kind="outline" title="I already have an account" onPress={() => router.push("/sign-in")} style={{ borderColor: "#2A3557" }} />
          <Text variant="small" style={{ textAlign: "center", color: palette.mutDark, fontSize: 12 }}>
            Are you a technician?{" "}
            <Text variant="small" onPress={() => router.push({ pathname: "/sign-in", params: { pro: "1" } })} style={{ color: palette.volt, fontFamily: fonts.bodyXBold, fontSize: 12 }}>Join as a pro</Text>
          </Text>
        </View>
      </Screen>
    </ThemeScope>
  );
}
