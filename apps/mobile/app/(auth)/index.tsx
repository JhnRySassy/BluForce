import { View } from "react-native";
import { router } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
import { LogoMark } from "@/components/Logo";
import { Btn, Screen, T } from "@/design/kit";
import { C } from "@/design/tokens";

/** A1 · Splash (BF-Splash) */
export default function Splash() {
  return (
    <ThemeScope mode="pro">
      <Screen bg={C.night} pad={[40, 28, 40]} scroll={false}>
        <View style={{ marginTop: "auto", gap: 22 }}>
          <LogoMark size={76} />
          <T d s={56} lh={0.95} c={C.white}>
            BLU
            <T d s={56} lh={0.95} c="#5C74FF">
              FORCE
            </T>
          </T>
          <T d w={700} s={24} c={C.sub}>
            {"Skilled hands,\non demand."}
          </T>
        </View>
        <View style={{ gap: 12, marginTop: 40 }}>
          <Btn
            kind="volt"
            title="Get started"
            iconRight="next"
            onPress={() => router.push("/onboarding-intro")}
          />
          <Btn
            kind="pline"
            title="I already have an account"
            onPress={() => router.push("/sign-in")}
          />
          <T s={12} c={C.plbl} center>
            Are you a technician?{" "}
            <T
              s={12}
              w={800}
              c={C.volt}
              onPress={() =>
                router.push({ pathname: "/sign-in", params: { pro: "1" } })
              }
            >
              Join as a pro
            </T>
          </T>
        </View>
      </Screen>
    </ThemeScope>
  );
}
