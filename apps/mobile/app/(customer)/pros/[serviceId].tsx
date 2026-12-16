import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { catalog } from "@/services";
import { useBookingFlow } from "@/booking/BookingFlow";
import { useDefaultAddress } from "@/hooks/useHome";
import { km, shortName } from "@/lib/format";
import {
  Avatar,
  Card,
  Chip,
  Empty,
  ErrorNote,
  Lbl,
  Row,
  Screen,
  Skeleton,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const SORTS = ["Best rated", "Nearest", "Most jobs"] as const;

/** E · Find a pro (BF-Pros) */
export default function FindPro() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const { at, address } = useDefaultAddress();
  const { draft, update } = useBookingFlow();
  const [avail, setAvail] = useState(true);
  const [sort, setSort] = useState(0);
  const svc = useQuery({
    queryKey: ["service", serviceId],
    queryFn: () => catalog.service(serviceId),
  });
  const q = useQuery({
    queryKey: ["service-pros", serviceId, at?.lat, at?.lng],
    queryFn: () => catalog.prosFor(serviceId, at),
  });
  let list = (q.data ?? []).filter((p) => !avail || p.isOnline);
  list = [...list].sort((a, b) =>
    sort === 1
      ? (a.distanceKm ?? 99) - (b.distanceKm ?? 99)
      : sort === 2
        ? b.completedJobs - a.completedJobs
        : b.ratingAvg - a.ratingAvg,
  );
  const nearest = [...(q.data ?? [])]
    .filter((p) => p.distanceKm != null)
    .sort((a, b) => a.distanceKm! - b.distanceKm!)[0]?.id;
  const topRated = [...(q.data ?? [])]
    .filter((p) => p.ratingCount >= 10)
    .sort((a, b) => b.ratingAvg - a.ratingAvg)[0]?.id;
  const units = draft.serviceId === serviceId ? draft.quantity : 1;
  const sub = [
    svc.data?.name,
    units > 1 ? `${units} units` : null,
    address?.city,
  ]
    .filter(Boolean)
    .join(" · ");
  const select = (id: string | null, name: string | null) => {
    if (svc.data)
      update((d) =>
        d.forService(svc.data.id, svc.data.name).choosePro(id, name),
      );
    router.push("/book/details");
  };
  return (
    <Screen nav={false} pad={[20, 20, 112]}>
      <Top fallback={`/service/${serviceId}`}>
        <View>
          <T d s={22}>
            Choose a pro
          </T>
          <T s={12} mut>
            {sub}
          </T>
        </View>
      </Top>
      <Tap
        onPress={() => select(null, null)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 18,
          borderRadius: 24,
          backgroundColor: C.night,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 16,
            backgroundColor: C.volt,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="bolt" size={22} color={C.night} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T w={700} c={C.white}>
            Auto-match me
          </T>
          <T s={13} c={C.sub}>
            Fastest available top-rated pro
          </T>
        </View>
        <Icon name="next" size={22} color={C.white} />
      </Tap>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -20, flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
      >
        <Chip
          label="● Available now"
          on={avail}
          onPress={() => setAvail(!avail)}
        />
        {SORTS.map((n, i) => (
          <Chip key={n} label={n} on={sort === i} onPress={() => setSort(i)} />
        ))}
      </ScrollView>
      <Lbl>{`${list.length} pro${list.length === 1 ? "" : "s"} match`}</Lbl>
      {q.isLoading && [0, 1, 2].map((i) => <Skeleton key={i} h={140} />)}
      {q.error && (
        <ErrorNote message="Couldn’t load pros." onRetry={() => q.refetch()} />
      )}
      {!q.isLoading && list.length === 0 && (
        <Empty
          icon="users"
          title="No pros online right now"
          body="Auto-match sends your request to the next verified pro who comes online."
        />
      )}
      {list.map((p) => {
        const tag =
          p.id === topRated ? "Top rated" : p.id === nearest ? "Closest" : null;
        return (
          <Card key={p.id} style={{ padding: 16, gap: 14 }}>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Avatar
                name={p.fullName}
                uri={p.avatarUrl}
                size={60}
                radius={20}
                fs={18}
              />
              <View style={{ flex: 1, gap: 3 }}>
                <Row>
                  <T s={16} w={700} style={{ flexShrink: 1 }}>
                    {shortName(p.fullName)}{" "}
                    <T s={16} w={700} c={C.blue}>
                      ✓
                    </T>
                  </T>
                  {tag && (
                    <View
                      style={{
                        paddingVertical: 3,
                        paddingHorizontal: 8,
                        borderRadius: 6,
                        backgroundColor: C.volt,
                      }}
                    >
                      <T s={10} w={800}>
                        {tag}
                      </T>
                    </View>
                  )}
                </Row>
                <T s={13} mut>
                  {p.specialty}
                  {p.yearsExperience ? ` · ${p.yearsExperience} yrs` : ""}
                </T>
                <T s={13} w={700}>
                  ★ {p.ratingAvg.toFixed(1)} · {p.completedJobs} jobs
                  {p.distanceKm != null ? ` · ${km(p.distanceKm)}` : ""}
                </T>
              </View>
            </View>
            <Row>
              <View
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 10,
                  borderRadius: 999,
                  backgroundColor: p.isOnline ? C.okBg : C.warnBg,
                }}
              >
                <T s={12} w={800} c={p.isOnline ? C.ok : "#9A6200"}>
                  {p.isOnline ? "Available now" : "Books ahead"}
                </T>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Chip
                  label="Profile"
                  onPress={() => router.push(`/pro-profile/${p.id}`)}
                />
                <Chip
                  label="Select"
                  on
                  onPress={() => select(p.id, p.fullName)}
                />
              </View>
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
