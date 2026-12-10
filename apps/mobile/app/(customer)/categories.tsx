import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useServices } from "@/hooks/useCatalog";
import { pesoWhole } from "@/lib/format";
import {
  Btn,
  Card,
  ErrorNote,
  Screen,
  Skeleton,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C, GROUPS, GROUP_ORDER, type GroupKey } from "@/design/tokens";

/** C · Categories (BF-Categories) */
export default function Categories() {
  const { group } = useLocalSearchParams<{ group?: string }>();
  const [g, setG] = useState<GroupKey>(
    (GROUP_ORDER as string[]).includes(group ?? "")
      ? (group as GroupKey)
      : "aircon",
  );
  const { services, custom, isLoading, error, refetch } = useServices();
  const list = services.filter((s) => (s.group ?? "carpentry") === g);
  const x = GROUPS[g];
  return (
    <Screen pad={[20, 20, 112]}>
      <Top fallback="/">
        <T d s={24}>
          All services
        </T>
      </Top>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {GROUP_ORDER.map((k) => {
          const on = k === g;
          return (
            <Tap
              key={k}
              a11y={GROUPS[k].tab}
              onPress={() => setG(k)}
              style={{
                width: "48.5%",
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                minHeight: 60,
                paddingHorizontal: 14,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: C.line,
                backgroundColor: on ? C.night : C.white,
              }}
            >
              <Icon
                name={GROUPS[k].icon as IconName}
                size={22}
                color={on ? C.volt : C.night}
              />
              <T
                s={14}
                w={800}
                c={on ? C.volt : C.night}
                lines={1}
                style={{ flexShrink: 1 }}
              >
                {GROUPS[k].tab}
              </T>
            </Tap>
          );
        })}
      </View>
      <View
        style={{
          padding: 20,
          borderRadius: 26,
          backgroundColor: C.blue,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 18,
            backgroundColor: C.white,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={x.icon as IconName} size={28} color={C.blue} />
        </View>
        <View>
          <T d s={26} c={C.white}>
            {x.tab}
          </T>
          <T s={13} c={C.infoBg2}>
            {list.length} service{list.length === 1 ? "" : "s"} · fixed prices
          </T>
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} h={72} />)}
        {error && (
          <ErrorNote
            message="Couldn’t load services."
            onRetry={() => refetch()}
          />
        )}
        {list.map((s) => (
          <Card
            key={s.id}
            onPress={() => router.push(`/service/${s.id}`)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 16,
            }}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <T s={15} w={700}>
                {s.name}
              </T>
              <T s={12} mut>
                {s.estDuration || "varies"} ·{" "}
                {s.basePriceCents
                  ? `from ${pesoWhole(s.basePriceCents)}`
                  : "quoted by pro"}
              </T>
            </View>
            <View
              style={{
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: 999,
                backgroundColor: C.night,
              }}
            >
              <T s={13} w={800} c={C.white}>
                Book
              </T>
            </View>
          </Card>
        ))}
      </View>
      <Card style={{ padding: 18, gap: 10 }}>
        <T w={700}>Can't find it?</T>
        <T s={13} lh={1.5} mut>
          Describe any job and nearby pros will send a quote.
        </T>
        {custom && (
          <Btn
            kind="line"
            title="Request a custom job"
            onPress={() => router.push(`/service/${custom.id}`)}
          />
        )}
      </Card>
    </Screen>
  );
}
