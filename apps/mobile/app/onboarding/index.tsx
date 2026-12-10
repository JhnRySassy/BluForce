import { View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { useOnboarding } from "@/providers/OnboardingContext";
import { Btn, H, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** A4b · Choose your role (BF-Role) */
export default function Role() {
  const { signOut } = useAuth();
  const { draft, set } = useOnboarding();
  const cards = [
    {
      key: "customer" as const,
      t: "I need a service",
      d: "Book verified pros for aircon, plumbing, electrical and more.",
      icon: "search" as const,
      chip: C.infoBg,
      chipFg: C.blue,
    },
    {
      key: "pro" as const,
      t: "I’m a technician",
      d: "Get jobs near you, set your own hours and cash out to GCash.",
      icon: "tool" as const,
      chip: C.warnBg,
      chipFg: C.amber,
    },
  ];
  const hint = draft.pro
    ? draft.customer
      ? "We’ll start with your customer profile. Finish Pro verification (ID, NBI and skills) any time from Me."
      : "Pros are verified with ID, NBI and skills before the first job."
    : "Customers can book right away. No verification needed.";
  const any = draft.customer || draft.pro;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top onBack={() => void signOut()} />
      <View style={{ gap: 8 }}>
        <H s={34} lh={1.04}>
          How will you use BLUFORCE?
        </H>
        <T s={15} lh={1.5} c={C.slate}>
          Pick one or both. You can add the other anytime in Me.
        </T>
      </View>
      <View style={{ gap: 12 }}>
        {cards.map((c) => {
          const on = draft[c.key];
          return (
            <Tap
              key={c.key}
              role="checkbox"
              a11y={c.t}
              onPress={() => set({ [c.key]: !on })}
              style={{
                gap: 14,
                padding: 20,
                minHeight: 176,
                borderRadius: 28,
                borderWidth: 1.5,
                borderColor: on ? C.night : C.line2,
                backgroundColor: on ? C.night : C.white,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 18,
                    backgroundColor: on ? C.volt : c.chip,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    name={c.icon}
                    size={26}
                    color={on ? C.night : c.chipFg}
                  />
                </View>
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 99,
                    borderWidth: 2,
                    borderColor: on ? C.volt : C.line2,
                    backgroundColor: on ? C.volt : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {on && (
                    <Icon name="check" size={16} color={C.night} width={3} />
                  )}
                </View>
              </View>
              <View style={{ gap: 4 }}>
                <T d s={24} lh={1.1} c={on ? C.white : C.night}>
                  {c.t}
                </T>
                <T s={14} lh={1.5} c={on ? C.sub : C.slate}>
                  {c.d}
                </T>
              </View>
            </Tap>
          );
        })}
      </View>
      <T s={13} lh={1.5} c={C.slate}>
        {hint}
      </T>
      <View style={{ marginTop: "auto", paddingBottom: 8 }}>
        {any ? (
          <Btn
            title="Continue"
            onPress={() =>
              router.push(
                draft.customer
                  ? "/onboarding/permissions"
                  : "/onboarding/setup",
              )
            }
          />
        ) : (
          <View
            style={{
              minHeight: 56,
              borderRadius: 999,
              backgroundColor: C.line2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T s={16} w={800} c={C.slate}>
              Pick at least one
            </T>
          </View>
        )}
      </View>
    </Screen>
  );
}
