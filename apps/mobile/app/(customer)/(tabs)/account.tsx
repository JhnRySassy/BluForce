import { useState } from "react";
import { Alert, View } from "react-native";
import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { pesoWhole } from "@/lib/format";
import { Avatar, Card, Screen, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const LANG: Record<string, string> = {
  en: "English",
  fil: "Filipino",
  ceb: "Cebuano",
};
const pretty = (p: string | null) =>
  (p ?? "").replace(/^\+63(\d{3})(\d{3})(\d{4})$/, "+63 $1 $2 $3");

/** I3 · Me (BF-Account) */
export default function Me() {
  const { profile, switchMode } = useAuth();
  const s = useQuery({
    queryKey: ["me-summary"],
    queryFn: () => account.summary(),
  });
  const ref = useQuery({
    queryKey: ["referral"],
    queryFn: () => account.referral(),
  });
  const [busy, setBusy] = useState(false);
  const toPro = async () => {
    // No pro account yet → show P0 first; the account is only created on "Start verification".
    if (!profile?.isPro) { router.push("/become-pro"); return; }
    setBusy(true);
    try {
      await switchMode("pro");
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const a: [string, string, string, Href][] = [
    [
      "M12 21s-7-6.2-7-12a7 7 0 1114 0c0 5.8-7 12-7 12z",
      "Saved addresses",
      s.data
        ? `${s.data.addresses} address${s.data.addresses === 1 ? "" : "es"}`
        : "",
      "/addresses",
    ],
    [
      "M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H3zM3 7V5a2 2 0 012-2h11v4",
      "Wallet & payment",
      s.data?.defaultMethod ?? "Add a method",
      "/wallet",
    ],
    [
      "M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z",
      "Favorite pros",
      s.data ? `${s.data.favorites} saved` : "",
      "/favorites",
    ],
    [
      "M3 9h18v4H3zM5 13h14v8H5zM12 9v12",
      "Refer & earn",
      ref.data ? `Code ${ref.data.code}` : "",
      "/refer",
    ],
  ];
  const b: [string, string, string, Href][] = [
    [
      "M6 8a6 6 0 0112 0c0 7 3 8 3 8H3s3-1 3-8",
      "Notifications",
      "Push, SMS",
      "/notifications",
    ],
    [
      "M3 5h18v12H3z",
      "Language",
      LANG[profile?.preferences?.language ?? "en"] ?? "English",
      "/language",
    ],
    [
      "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z",
      "Privacy & security",
      "",
      "/privacy",
    ],
    [
      "M12 3a9 9 0 110 18 9 9 0 010-18zM12 17h.01M9.5 9.5a2.5 2.5 0 114 2c-1 .6-1.5 1.2-1.5 2.5",
      "Help center",
      "24/7 chat",
      "/help",
    ],
  ];
  const group = (rows: typeof a, color: string) => (
    <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
      {rows.map(([d, t, sub, href], i) => (
        <Tap
          key={t}
          a11y={t}
          onPress={() => router.push(href)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 58,
            borderBottomWidth: i < rows.length - 1 ? 1 : 0,
            borderBottomColor: C.muteBg,
          }}
        >
          <Icon d={d} size={20} color={color} />
          <T s={15} w={700} flex>
            {t}
          </T>
          <T s={13} mut>
            {sub}
          </T>
          <Icon name="next" size={16} color={C.night} />
        </Tap>
      ))}
    </Card>
  );
  return (
    <Screen nav refreshing={s.isRefetching} onRefresh={() => s.refetch()}>
      <T d s={34}>
        Me
      </T>
      <View
        style={{
          padding: 20,
          borderRadius: 28,
          backgroundColor: C.night,
          flexDirection: "row",
          gap: 14,
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        <Avatar
          name={profile?.fullName}
          uri={profile?.avatarUrl}
          size={64}
          radius={22}
          bg={C.blue}
          fg={C.white}
          fs={22}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <T s={18} w={700} c={C.white}>
            {profile?.fullName}
          </T>
          <T s={13} c={C.sub}>
            {pretty(profile?.phone ?? null) || profile?.email}
          </T>
          <T
            s={13}
            w={800}
            c={C.volt}
            onPress={() => router.push("/edit-profile")}
          >
            Edit profile
          </T>
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          [String(s.data?.bookings ?? "—"), "bookings"],
          [s.data ? pesoWhole(s.data.creditsCents) : "—", "credits"],
          [s.data?.tier.split(" ")[0] ?? "—", "member"],
        ].map(([v, l]) => (
          <Card key={l} style={{ flex: 1, minWidth: 0, paddingVertical: 14, paddingHorizontal: 12, gap: 2 }}>
            <T d s={19} w={700} lines={1}>
              {v}
            </T>
            <T s={12} mut lines={1}>
              {l}
            </T>
          </Card>
        ))}
      </View>
      {group(a, C.blue)}
      {group(b, C.slate)}
      <Tap
        onPress={toPro}
        disabled={busy}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 16,
          borderRadius: 22,
          backgroundColor: C.volt,
          opacity: busy ? 0.7 : 1,
        }}
      >
        <Icon name="tool" size={22} color={C.night} />
        <View style={{ flex: 1 }}>
          <T w={700}>{profile?.isPro ? "Switch to Pro" : "Become a pro"}</T>
          <T s={12}>
            {profile?.isPro
              ? "See job requests and manage your work."
              : "Add Pro mode to this account and start earning."}
          </T>
        </View>
        <Icon name="next" size={18} color={C.night} />
      </Tap>
      <Tap
        onPress={() => router.push("/logout")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          justifyContent: "center",
          minHeight: 48,
        }}
      >
        <Icon name="logout" size={18} color={C.bad} />
        <T w={800} c={C.bad}>
          Log out
        </T>
      </Tap>
    </Screen>
  );
}
