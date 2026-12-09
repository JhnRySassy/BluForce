import { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Row, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

const SLIDES = [
  { k: "Book in 60 seconds", t: "Tap the search orb, say what’s broken, pick a time. Done.", c: "#1A2E94" },
  { k: "Verified pros only", t: "Every pro passes ID, skills and background checks before their first job.", c: "#0A1128" },
  { k: "Fixed price, tracked live", t: "See the price before you book and watch your pro arrive on the map.", c: "#14A44D" },
];

/** A2 · Onboarding slides (design: BF-Onboarding) */
export default function OnboardingIntro() {
  const [i, setI] = useState(0);
  const s = SLIDES[i]!; const last = i === SLIDES.length - 1;
  return (
    <Screen scroll={false} bg={palette.cream} style={{ paddingTop: space(5), paddingBottom: space(8), gap: space(5) }}>
      <Row justify="space-between">
        <Text variant="label">BLUFORCE</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace("/sign-in")} hitSlop={10}><Text style={{ fontFamily: fonts.bodyXBold, fontSize: 14, color: palette.blue }}>Skip</Text></Pressable>
      </Row>
      <View style={{ height: 420, borderRadius: 36, backgroundColor: s.c, alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <View style={{ width: 220, padding: 18, borderRadius: 26, backgroundColor: palette.white, gap: 10, shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 25, shadowOffset: { width: 0, height: 20 }, elevation: 12 }}>
          <Row justify="space-between">
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: palette.blueSoft, alignItems: "center", justifyContent: "center" }}><Ionicons name="snow-outline" size={22} color={palette.blue} /></View>
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: palette.okBg }}><Text style={{ color: palette.ok, fontSize: 11, fontFamily: fonts.bodyXBold }}>ON THE WAY</Text></View>
          </Row>
          <Text variant="bodyBold">Aircon cleaning</Text>
          <Text variant="small" muted>Mark Anthony R. · 8 min away</Text>
          <View style={{ height: 6, borderRadius: 999, backgroundColor: "#EEF0E8", overflow: "hidden" }}><View style={{ width: "64%", height: "100%", backgroundColor: palette.blue }} /></View>
        </View>
      </View>
      <Row gap={1.5}>{SLIDES.map((_, j) => <View key={j} style={{ height: 8, width: j === i ? 28 : 8, borderRadius: 999, backgroundColor: j === i ? palette.navy : "#C9CDBF" }} />)}</Row>
      <Text style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 37, letterSpacing: -1 }}>{s.k}</Text>
      <Text style={{ fontSize: 16, lineHeight: 25, color: "#3D4559", fontFamily: fonts.body }}>{s.t}</Text>
      <View style={{ marginTop: "auto" }}>
        {last ? <Button title="Continue with phone number" onPress={() => router.replace("/sign-in")} /> : <Button title="Next" onPress={() => setI(i + 1)} />}
      </View>
    </Screen>
  );
}
