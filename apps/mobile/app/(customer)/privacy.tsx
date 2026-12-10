import { Alert, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PreferencesDTO } from "@bluforce/shared";
import { useAuth } from "@/providers/AuthProvider";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { Card, Lbl, Row, Screen, T, Tap, Toggle, Top } from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C } from "@/design/tokens";

const ITEMS: [keyof PreferencesDTO, string, string][] = [
  [
    "shareLiveLocation",
    "Share live location during a job",
    "Your pro sees where you are while on the way.",
  ],
  [
    "personalizedOffers",
    "Personalized offers",
    "Use my bookings to suggest services.",
  ],
  ["marketing", "Marketing messages", "Promos and news by SMS and email."],
  [
    "readReceipts",
    "Read receipts in chat",
    "Let pros see when you’ve read their message.",
  ],
];

/** I14 · Privacy & security (BF-Privacy) */
export default function Privacy() {
  const { session } = useAuth();
  const qc = useQueryClient();
  const prefs = useQuery({
    queryKey: ["preferences"],
    queryFn: () => account.preferences(),
  });
  const devices = useQuery({
    queryKey: ["devices"],
    queryFn: () => account.devices(),
  });
  const set = useMutation({
    mutationFn: (p: Partial<PreferencesDTO>) => account.setPreferences(p),
    onMutate: async (p) => {
      qc.setQueryData<PreferencesDTO>(["preferences"], (old) =>
        old ? { ...old, ...p } : old,
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["preferences"] }),
  });
  const exp = useMutation({
    mutationFn: () => account.requestExport(),
    onSuccess: () =>
      Alert.alert(
        "Request sent",
        "We’ll email a copy of your data within 48 hours.",
      ),
    onError: (e) => Alert.alert(errorMessage(e)),
  });
  const method = session?.user.phone
    ? "Phone OTP"
    : session?.user.app_metadata?.provider === "google"
      ? "Google"
      : session?.user.app_metadata?.provider === "apple"
        ? "Apple"
        : "Email";
  const link = (
    icon: IconName,
    title: string,
    right: string,
    onPress: () => void,
    last?: boolean,
    danger?: boolean,
  ) => (
    <Tap
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 60,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: C.muteBg,
      }}
    >
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <Icon name={icon} size={22} color={danger ? C.red : C.night} />
        <T s={15} w={700} c={danger ? C.red : C.night}>
          {title}
        </T>
      </View>
      <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
        <T s={13} mut>
          {right}
        </T>
        <Icon name="next" size={16} color={danger ? C.red : C.night} />
      </View>
    </Tap>
  );
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Privacy & security" titleSize={26} fallback="/account" />
      <Lbl>Your data</Lbl>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {ITEMS.map(([k, n, d], i) => (
          <Row
            key={k}
            style={{
              minHeight: 76,
              borderBottomWidth: i < ITEMS.length - 1 ? 1 : 0,
              borderBottomColor: C.muteBg,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <T s={15} w={700}>
                {n}
              </T>
              <T s={12} lh={1.4} mut>
                {d}
              </T>
            </View>
            <Toggle
              a11y={n}
              on={Boolean(prefs.data?.[k])}
              onPress={() => set.mutate({ [k]: !prefs.data?.[k] })}
            />
          </Row>
        ))}
      </Card>
      <Lbl style={{ marginTop: 6 }}>Security</Lbl>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {link("lock", "Sign-in method", method, () => router.push("/security"))}
        {link(
          "device",
          "Trusted devices",
          String(devices.data?.length ?? ""),
          () => router.push("/devices"),
        )}
        {link(
          "download",
          "Download my data",
          exp.isPending ? "Sending…" : "",
          () => exp.mutate(),
          true,
        )}
      </Card>
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {link(
          "trash",
          "Delete account",
          "",
          () => router.push("/delete-account"),
          true,
          true,
        )}
      </Card>
      <T s={12} lh={1.5} c={C.slate}>
        Deleting your account removes your bookings, saved addresses and wallet
        credits. This can’t be undone.
      </T>
    </Screen>
  );
}
