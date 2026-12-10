import { useState } from "react";
import { Platform, View } from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import { registerForPush } from "@/lib/push";
import { Btn, Card, Screen, T, Top } from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C } from "@/design/tokens";

type Choice = "allowed" | "skipped" | null;

/** A4c · Permissions (BF-Permissions) */
export default function Permissions() {
  const [loc, setLoc] = useState<Choice>(null);
  const [notif, setNotif] = useState<Choice>(null);
  const next = () => router.push("/onboarding/setup");
  const advance = (l: Choice, n: Choice) => {
    if (l && (n || Platform.OS === "web")) next();
  };
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top title="Allow a few things" titleSize={26} />
      <T s={15} lh={1.5} c={C.slate}>
        You can change these anytime in your phone’s settings. Without them, you
        can still enter an address and check Inbox manually.
      </T>
      <PermCard
        icon="pin"
        title="Use your location"
        body="Find verified pros near you and share your arrival with your pro."
        allow="Allow while using"
        state={loc}
        onAllow={async () => {
          const r = await Location.requestForegroundPermissionsAsync().catch(
            () => null,
          );
          const v = r?.granted ? "allowed" : "skipped";
          setLoc(v);
          advance(v, notif);
        }}
        onSkip={() => {
          setLoc("skipped");
          advance("skipped", notif);
        }}
      />
      {Platform.OS !== "web" && (
        <PermCard
          icon="bell"
          title="Turn on notifications"
          body="Know when your pro accepts, is on the way, and when the job is done."
          allow="Allow"
          state={notif}
          onAllow={async () => {
            const t = await registerForPush().catch(() => null);
            const v = t ? "allowed" : "skipped";
            setNotif(v);
            advance(loc, v);
          }}
          onSkip={() => {
            setNotif("skipped");
            advance(loc, "skipped");
          }}
        />
      )}
    </Screen>
  );
}

function PermCard({
  icon,
  title,
  body,
  allow,
  state,
  onAllow,
  onSkip,
}: {
  icon: IconName;
  title: string;
  body: string;
  allow: string;
  state: Choice;
  onAllow: () => void;
  onSkip: () => void;
}) {
  return (
    <Card style={{ padding: 20, gap: 14 }}>
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: 14,
          backgroundColor: C.infoBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={22} color={C.blue} />
      </View>
      <View style={{ gap: 4 }}>
        <T d s={22}>
          {title}
        </T>
        <T s={14} lh={1.5} c={C.slate}>
          {body}
        </T>
      </View>
      {state ? (
        <T s={14} w={800} c={state === "allowed" ? C.ok : C.slate}>
          {state === "allowed"
            ? "✓ Allowed"
            : "Not now · you can turn it on later"}
        </T>
      ) : (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Btn
            title={allow}
            onPress={onAllow}
            style={{ flex: 1, minHeight: 48 }}
            small
          />
          <Btn
            kind="line"
            title="Not now"
            onPress={onSkip}
            style={{ flex: 1, minHeight: 48 }}
            small
          />
        </View>
      )}
    </Card>
  );
}
