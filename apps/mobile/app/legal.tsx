import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ThemeScope } from "@/providers/ThemeProvider";
import { Card, Screen, T, Tap, Top } from "@/design/kit";
import { C } from "@/design/tokens";
import { LEGAL_UPDATED, PRIVACY, TERMS } from "@/content/legal";

/** A3b · Terms & Privacy (BF-Legal) — reachable signed in or out. */
export default function Legal() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [t, setT] = useState(tab === "1" ? 1 : 0);
  const [open, setOpen] = useState<number | null>(null);
  const items = t === 0 ? TERMS : PRIVACY;
  return (
    <ThemeScope mode="customer">
      <Screen pad={[20, 20, 20]} gap={18}>
        <Top title="Terms & Privacy" titleSize={26} />
        <View
          accessibilityRole="tablist"
          style={{
            flexDirection: "row",
            gap: 4,
            padding: 4,
            borderRadius: 999,
            backgroundColor: C.line,
          }}
        >
          {["Terms of Service", "Privacy Policy"].map((n, i) => (
            <Tap
              key={n}
              role="tab"
              a11y={n}
              onPress={() => {
                setT(i);
                setOpen(null);
              }}
              style={{
                flex: 1,
                minHeight: 48,
                borderRadius: 999,
                backgroundColor: t === i ? C.night : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <T s={14} w={800} c={t === i ? C.white : C.night}>
                {n}
              </T>
            </Tap>
          ))}
        </View>
        <T s={12} mut>
          Last updated {LEGAL_UPDATED}
        </T>
        <View style={{ gap: 10 }}>
          {items.map((it, i) => (
            <Card
              key={it.n}
              style={{ paddingVertical: 4, paddingHorizontal: 16 }}
              onPress={() => setOpen(open === i ? null : i)}
              a11y={it.n}
            >
              <View style={{ minHeight: 60, justifyContent: "center" }}>
                <T s={15} w={700}>
                  {it.n}
                </T>
                <T s={12} mut>
                  {it.d}
                </T>
              </View>
              {open === i && (
                <T s={14} lh={1.6} c={C.slate} style={{ marginBottom: 14 }}>
                  {it.body}
                </T>
              )}
            </Card>
          ))}
        </View>
      </Screen>
    </ThemeScope>
  );
}
