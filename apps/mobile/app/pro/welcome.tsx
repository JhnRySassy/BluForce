import { View } from "react-native";
import { router } from "expo-router";
import { Alert } from "react-native";
import { useAuth } from "@/providers/AuthProvider";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { Btn, Card, Lbl, Screen, Stripe, T, Tap, Top } from "@/design/kit";
import { Ln, Need, ProTag } from "@/design/pro";
import { C } from "@/design/tokens";

/** P0 · Welcome to BLUFORCE Pro (BF-T-Welcome) */
export default function Welcome() {
  const { profile, switchMode, setProfile } = useAuth();
  // "Not now" goes back to booking services: switch modes, or add Customer mode first if this account never had it.
  const notNow = () => void (profile?.isCustomer ? switchMode("customer") : account.enableRole("customer").then(setProfile)).catch((e) => Alert.alert(errorMessage(e)));
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top onBack={notNow}><ProTag /></Top>
      <View style={{ gap: 12 }}>
        <Stripe width={64} h={6} />
        <T d s={34} lh={1.05}>{"Welcome to\nBLUFORCE Pro"}</T>
        <T s={15} lh={1.55} c={C.pm}>Get matched with customers near you who need your skills. Let’s get you verified so you can start taking jobs.</T>
      </View>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        <Ln d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z" title="Job requests near you" sub="From customers inside your service area" />
        <Ln icon="peso" title="Keep 85% of every job" sub="Platform fee is 15%. Promos don’t lower your share." />
        <Ln icon="cash" title="Cash out to GCash or bank" sub="See every job’s earnings in the app" last />
      </Card>
      <View style={{ gap: 10 }}>
        <Lbl>What you’ll need</Lbl>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {["Government ID + selfie", "NBI clearance", "Skills or certificates", "GCash or bank account", "15-min orientation & quiz"].map((n) => <Need key={n} label={n} />)}
        </View>
        <T s={12} lh={1.5} c={C.pm}>Review takes 1–2 business days after everything is in.</T>
      </View>
      <View style={{ marginTop: "auto", gap: 4 }}>
        <Btn kind="volt" title="Start verification" iconRight="arrow" onPress={() => router.push("/pro/verify")} />
        <Tap onPress={notNow} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}><T s={14} w={700} c={C.pm}>Not now</T></Tap>
      </View>
    </Screen>
  );
}
