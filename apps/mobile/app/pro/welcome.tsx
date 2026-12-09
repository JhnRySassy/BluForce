import { router } from "expo-router";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/providers/AuthProvider";
import { IconTile, PBack, PButton, PCard, PLabel, PMut, PScreen, PText, Stripe } from "@/components/pro";
import { fonts, palette } from "@/theme";

const PERKS = [
  { icon: "location-outline" as const, t: "Job requests near you", d: "From customers inside your service area" },
  { icon: "wallet-outline" as const, t: "Keep 85% of every job", d: "Platform fee is 15%. Promos don’t lower your share." },
  { icon: "cash-outline" as const, t: "Cash out to GCash or bank", d: "See every job’s earnings in the app" },
];
const NEEDS = ["Government ID + selfie", "NBI clearance", "Skills or certificates", "GCash or bank account", "15-min orientation & quiz"];

/** P0 · Welcome to BLUFORCE Pro (design: BF-T-Welcome) */
export default function ProWelcome() {
  const { profile, switchMode } = useAuth();
  return (
    <PScreen footer={<>
      <PButton title="Start verification" icon="chevron-forward" onPress={() => router.push("/pro/verify")} />
      {profile?.isCustomer && <PButton kind="ghost" title="Not now" onPress={() => switchMode("customer")} />}
    </>}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 }}>
        {profile?.isCustomer ? <PBack onPress={() => switchMode("customer")} /> : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <PText size={12} weight="xbold" color={palette.proMut} style={{ letterSpacing: 1.4 }}>BLUFORCE</PText>
          <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: palette.volt }}><PText size={12} weight="xbold" color={palette.navy}>Pro</PText></View>
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Stripe />
        <PText size={34} weight="display">Welcome to{"\n"}BLUFORCE Pro</PText>
        <PMut size={15}>Get matched with customers near you who need your skills. Let’s get you verified so you can start taking jobs.</PMut>
      </View>
      <PCard style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
        {PERKS.map((p, i) => (
          <View key={p.t} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, borderBottomWidth: i < PERKS.length - 1 ? 1 : 0, borderColor: palette.navy3, paddingVertical: 8 }}>
            <IconTile icon={p.icon} />
            <View style={{ flex: 1 }}><PText size={15} weight="bold">{p.t}</PText><PMut size={12}>{p.d}</PMut></View>
          </View>
        ))}
      </PCard>
      <View style={{ gap: 10 }}>
        <PLabel>What you’ll need</PLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {NEEDS.map((n) => (
            <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 34, paddingHorizontal: 12, borderRadius: 999, backgroundColor: palette.navy2, borderWidth: 1, borderColor: palette.navy4 }}>
              <Ionicons name="checkmark" size={14} color={palette.volt} /><PText size={12} weight="bold" style={{ fontFamily: fonts.bodyBold }}>{n}</PText>
            </View>
          ))}
        </View>
        <PMut size={12}>Review takes 1–2 business days after everything is in.</PMut>
      </View>
    </PScreen>
  );
}
