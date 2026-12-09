import { useState } from "react";
import { Platform, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { registerForPush } from "@/lib/push";
import { Button, Header, Screen, Text } from "@/components/ui";
import { fonts, palette, space } from "@/theme";

type Choice = "allowed" | "skipped" | null;

/** A4c · Permissions (design: BF-Permissions) */
export default function Permissions() {
  const [loc, setLoc] = useState<Choice>(null); const [notif, setNotif] = useState<Choice>(null);
  const done = loc !== null && (notif !== null || Platform.OS === "web");
  const next = () => router.push("/onboarding/setup");
  const Card = ({ icon, title, body, state, onAllow, onSkip, allowLabel }: { icon: React.ComponentProps<typeof Ionicons>["name"]; title: string; body: string; state: Choice; onAllow: () => void; onSkip: () => void; allowLabel: string }) => (
    <View style={{ backgroundColor: palette.white, borderRadius: 24, borderWidth: 1, borderColor: palette.line, padding: space(5), gap: space(4) }}>
      <View style={{ flexDirection: "row", gap: space(3.5) }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: palette.blueSoft, alignItems: "center", justifyContent: "center" }}><Ionicons name={icon} size={22} color={palette.blue} /></View>
        <View style={{ flex: 1, gap: 4 }}><Text style={{ fontFamily: fonts.display, fontSize: 19, letterSpacing: -0.4 }}>{title}</Text><Text muted style={{ fontSize: 14, lineHeight: 20 }}>{body}</Text></View>
      </View>
      {state ? <Text variant="bodyBold" color={state === "allowed" ? palette.ok : palette.mut}>{state === "allowed" ? "✓ Allowed" : "Skipped — you can turn it on later"}</Text> : (
        <View style={{ flexDirection: "row", gap: space(2.5) }}>
          <Button title={allowLabel} onPress={onAllow} style={{ flex: 1 }} />
          <Button kind="outline" title="Not now" onPress={onSkip} style={{ flex: 1 }} />
        </View>
      )}
    </View>
  );
  return (
    <Screen bg={palette.cream} style={{ paddingTop: space(5), gap: space(5) }} footer={done ? <Button title="Continue" onPress={next} /> : <Button kind="ghost" title="Skip for now" onPress={next} />}>
      <Header onBack={router.back} />
      <Text style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 36, letterSpacing: -1 }}>Allow a few things</Text>
      <Text muted style={{ fontSize: 15 }}>You can change these anytime in your phone’s settings. Without them, you can still enter an address and check Inbox manually.</Text>
      <Card icon="location-outline" title="Use your location" body="Find verified pros near you and share your arrival with your pro." state={loc} allowLabel="Allow while using"
        onAllow={async () => { const r = await Location.requestForegroundPermissionsAsync().catch(() => null); setLoc(r?.granted ? "allowed" : "skipped"); }} onSkip={() => setLoc("skipped")} />
      {Platform.OS !== "web" && <Card icon="notifications-outline" title="Turn on notifications" body="Know when your pro accepts, is on the way, and when the job is done." state={notif} allowLabel="Allow"
        onAllow={async () => { const t = await registerForPush().catch(() => null); setNotif(t ? "allowed" : "skipped"); }} onSkip={() => setNotif("skipped")} />}
    </Screen>
  );
}
