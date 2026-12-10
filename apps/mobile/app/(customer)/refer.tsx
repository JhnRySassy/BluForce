import { Share, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { account } from "@/services";
import { pesoWhole } from "@/lib/format";
import { Btn, Card, Chip, Lbl, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I7 · Refer & earn (BF-Refer) */
export default function Refer() {
  const q = useQuery({
    queryKey: ["referral"],
    queryFn: () => account.referral(),
  });
  const [copied, setCopied] = useState(false);
  const r = q.data;
  const give = pesoWhole(r?.friendRewardCents ?? 20000),
    get = pesoWhole(r?.rewardCents ?? 20000);
  const steps = [
    [
      "Share your code",
      "Send it by message or social. Anyone new to BLUFORCE can use it.",
    ],
    [
      "They book a service",
      `Their ${give} discount applies automatically at checkout.`,
    ],
    [
      "You both earn",
      `Your ${get} lands in your wallet once their job is done.`,
    ],
  ];
  return (
    <Screen pad={[20, 20, 32]} gap={18}>
      <Top fallback="/account">
        <T d s={26} flex>
          Refer & earn
        </T>
      </Top>
      <View
        style={{
          borderRadius: 28,
          backgroundColor: C.blue,
          padding: 24,
          gap: 12,
        }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            backgroundColor: C.cream,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="giftBox" size={28} color={C.blue} />
        </View>
        <T
          d
          s={36}
          lh={1.05}
          w={700}
          c={C.white}
        >{`Give ${give},\nget ${get}.`}</T>
        <T s={14} lh={1.55} c="#E4E8FF">
          Friends get {give} off their first booking. You get {get} in credits
          when they finish it.
        </T>
      </View>
      <Card style={{ padding: 18, gap: 12 }}>
        <Lbl>Your code</Lbl>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <T d s={28} w={700} ls={0.02} flex>
            {r?.code ?? "…"}
          </T>
          <Chip
            label={copied ? "Copied" : "Copy"}
            a11y="Copy code"
            icon={<Icon name="copy" size={18} color={C.night} />}
            onPress={async () => {
              if (r) {
                await Clipboard.setStringAsync(r.code);
                setCopied(true);
              }
            }}
          />
        </View>
        <Btn
          title="Share your code"
          icon="share"
          disabled={!r}
          onPress={() =>
            r &&
            Share.share({
              message: `Get ${give} off your first BLUFORCE booking with my code ${r.code}. Skilled hands, on demand.`,
            })
          }
        />
      </Card>
      <Lbl>How it works</Lbl>
      <Card style={{ padding: 18, gap: 16 }}>
        {steps.map(([t, d], i) => (
          <View
            key={t}
            style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 99,
                backgroundColor: C.infoBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <T d s={16} c={C.blue}>
                {i + 1}
              </T>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T s={15} w={700}>
                {t}
              </T>
              <T s={13} lh={1.5} c={C.slate}>
                {d}
              </T>
            </View>
          </View>
        ))}
      </Card>
      <Lbl>Your referrals</Lbl>
      <Card style={{ paddingTop: 6, paddingHorizontal: 16 }}>
        <View
          style={{
            flexDirection: "row",
            gap: 12,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: C.muteBg,
          }}
        >
          <View style={{ flex: 1 }}>
            <T d s={26} w={700}>
              {r?.joined ?? 0}
            </T>
            <T s={12} mut>
              Friends joined
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <T d s={26} w={700}>
              {pesoWhole(r?.earnedCents ?? 0)}
            </T>
            <T s={12} mut>
              Credits earned
            </T>
          </View>
        </View>
        {r?.items.map((x) => (
          <View
            key={x.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              minHeight: 56,
              borderBottomWidth: 1,
              borderBottomColor: C.muteBg,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 99,
                backgroundColor: C.infoBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <T d s={16} c={C.blue}>
                {x.name[0]}
              </T>
            </View>
            <T s={14} w={700} flex>
              {x.name}
            </T>
            <T s={13} w={800} c={x.status === "invited" ? C.slate : C.ok}>
              {x.status === "rewarded"
                ? `Joined · +${pesoWhole(x.amountCents)}`
                : x.status === "joined"
                  ? "Joined"
                  : "Invited"}
            </T>
          </View>
        ))}
        {r && r.items.length === 0 && (
          <T s={13} mut style={{ paddingVertical: 16 }}>
            Friends who use your code show up here.
          </T>
        )}
      </Card>
      <T s={12} lh={1.5} c={C.slate}>
        Credits are used first on your next booking. New customers only. Limits
        and terms apply.
      </T>
    </Screen>
  );
}
