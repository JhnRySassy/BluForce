import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { catalog } from "@/services";
import { shortDate, shortName } from "@/lib/format";
import {
  Card,
  Chip,
  Empty,
  ErrorNote,
  Lbl,
  Loading,
  Row,
  Screen,
  Stars,
  T,
  Top,
} from "@/design/kit";
import { C } from "@/design/tokens";

/** I21 · Pro reviews (BF-Reviews) */
export default function ProReviews() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState("All");
  const pro = useQuery({
    queryKey: ["pro", id],
    queryFn: () => catalog.pro(id),
  });
  const q = useQuery({
    queryKey: ["pro-reviews", id],
    queryFn: () => catalog.proReviews(id),
  });
  if (q.isLoading) return <Loading />;
  if (q.error || !q.data)
    return (
      <Screen>
        <ErrorNote
          message="Couldn’t load reviews."
          onRetry={() => q.refetch()}
        />
      </Screen>
    );
  const d = q.data;
  const services = [
    ...new Set(
      d.items.map((r) => r.serviceName).filter((x): x is string => Boolean(x)),
    ),
  ];
  const filters = ["All", ...services.slice(0, 3)];
  const list = d.items.filter(
    (r) => filter === "All" || r.serviceName === filter,
  );
  const total = Object.values(d.distribution).reduce((a, b) => a + b, 0) || 1;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top
        title="Reviews"
        titleSize={26}
        sub={shortName(pro.data?.fullName)}
        fallback={`/pro-profile/${id}`}
      />
      <Card
        style={{
          padding: 18,
          flexDirection: "row",
          gap: 20,
          alignItems: "center",
        }}
      >
        <View style={{ alignItems: "center", gap: 4 }}>
          <T d s={44} lh={1} w={700}>
            {d.count ? d.avg.toFixed(1) : "—"}
          </T>
          <Stars n={d.avg} size={13} gap={1} />
          <T s={12} mut>
            {d.count} review{d.count === 1 ? "" : "s"}
          </T>
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          {([5, 4, 3, 2, 1] as const).map((s) => (
            <View
              key={s}
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <T s={12} style={{ width: 10 }}>
                {s}
              </T>
              <View
                style={{
                  flex: 1,
                  height: 8,
                  borderRadius: 99,
                  backgroundColor: C.line,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: "100%",
                    width: `${Math.round((d.distribution[s] / total) * 100)}%`,
                    backgroundColor: C.blue,
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      </Card>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8 }}
      >
        {filters.map((f) => (
          <Chip
            key={f}
            label={f}
            on={filter === f}
            onPress={() => setFilter(f)}
          />
        ))}
      </ScrollView>
      {list.length === 0 && (
        <Empty
          icon="star"
          title="No reviews yet"
          body="Reviews show up here after completed jobs."
        />
      )}
      {list.map((r) => (
        <Card key={r.id} style={{ padding: 16, gap: 8 }}>
          <Row>
            <View
              style={{ flexDirection: "row", gap: 10, alignItems: "center" }}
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
                  {r.authorName[0]}
                </T>
              </View>
              <T s={14} w={700}>
                {r.authorName}
              </T>
            </View>
            <T s={12} mut>
              {shortDate(r.createdAt)}
            </T>
          </Row>
          <Stars n={r.rating} />
          {r.comment ? (
            <T s={14} lh={1.55}>
              {r.comment}
            </T>
          ) : null}
          {r.reply ? (
            <T s={13} lh={1.5} mut>
              Reply: {r.reply}
            </T>
          ) : null}
          {r.serviceName ? <Lbl>{r.serviceName}</Lbl> : null}
        </Card>
      ))}
    </Screen>
  );
}
