import { View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { account } from "@/services";
import { Card, Lbl, Radio, Row, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const LANGS = [
  ["en", "English", "Default"],
  ["fil", "Filipino", "Tagalog"],
  ["ceb", "Cebuano", "Bisaya"],
] as const;

/** I13 · Language & region (BF-Language) */
export default function Language() {
  const { profile, reloadProfile } = useAuth();
  const qc = useQueryClient();
  const cur = profile?.preferences?.language ?? "en";
  const set = useMutation({
    mutationFn: (language: "en" | "fil" | "ceb") =>
      account.setPreferences({ language }),
    onSuccess: () => {
      void reloadProfile();
      void qc.invalidateQueries({ queryKey: ["preferences"] });
    },
  });
  const sel = set.isPending ? set.variables : cur;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Language & region" titleSize={26} fallback="/account" />
      <Lbl>App language</Lbl>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {LANGS.map(([k, n, d]) => {
          const on = sel === k;
          return (
            <Tap
              key={k}
              role="radio"
              a11y={n}
              onPress={() => set.mutate(k)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 64,
                paddingHorizontal: 16,
                borderRadius: 18,
                borderWidth: 1.5,
                borderColor: on ? C.night : C.line,
                backgroundColor: on ? C.night : C.white,
              }}
            >
              <Radio
                on={on}
                ring={on ? C.volt : C.line2}
                dot={on ? C.volt : "transparent"}
              />
              <View style={{ flex: 1 }}>
                <T s={16} w={700} c={on ? C.white : C.night}>
                  {n}
                </T>
                <T s={12} c={on ? C.sub : C.slate}>
                  {d}
                </T>
              </View>
            </Tap>
          );
        })}
      </View>
      <Lbl style={{ marginTop: 6 }}>Region</Lbl>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        <Row
          style={{
            minHeight: 60,
            borderBottomWidth: 1,
            borderBottomColor: C.muteBg,
          }}
        >
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Icon name="globe" size={22} color={C.night} />
            <T w={700}>Country</T>
          </View>
          <T mut>Philippines</T>
        </Row>
        <Row
          style={{
            minHeight: 60,
            borderBottomWidth: 1,
            borderBottomColor: C.muteBg,
          }}
        >
          <T w={700}>Currency</T>
          <T mut>Philippine peso (₱)</T>
        </Row>
        <Row style={{ minHeight: 60 }}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Icon
              d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"
              size={22}
              color={C.night}
            />
            <T w={700}>Time zone</T>
          </View>
          <T mut>Manila (GMT+8)</T>
        </Row>
      </Card>
      <T s={12} lh={1.5} c={C.slate}>
        Currency and time zone follow your region. Language changes the whole
        app, including messages from support.
      </T>
    </Screen>
  );
}
