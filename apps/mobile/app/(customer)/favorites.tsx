import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { account } from "@/services";
import { shortName } from "@/lib/format";
import { Avatar, Card, Empty, Screen, T, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** Me › Favorite pros (cards as on E · Find a pro). */
export default function Favorites() {
  const q = useQuery({
    queryKey: ["favorites"],
    queryFn: () => account.favorites(),
  });
  return (
    <Screen pad={[20, 20, 32]}>
      <Top title="Favorite pros" titleSize={26} fallback="/account" />
      {q.data?.length === 0 && (
        <Empty
          icon="heart"
          title="No favorites yet"
          body="Tap the heart on a pro’s profile or after rating a job."
        />
      )}
      {q.data?.map((p) => (
        <Card
          key={p.id}
          onPress={() => router.push(`/pro-profile/${p.id}`)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            padding: 14,
          }}
        >
          <Avatar name={p.fullName} uri={p.avatarUrl} size={56} radius={18} />
          <View style={{ flex: 1, gap: 3 }}>
            <T s={15} w={700}>
              {shortName(p.fullName)}{" "}
              <T s={15} w={700} c={C.blue}>
                ✓
              </T>
            </T>
            <T s={12} w={700}>
              ★ {p.ratingAvg.toFixed(1)} · {p.completedJobs} jobs
            </T>
            <T s={12} w={800} c={p.isOnline ? C.ok : C.slate}>
              {p.isOnline ? "Available now" : "Offline"}
            </T>
          </View>
          <Icon name="next" size={18} color={C.night} />
        </Card>
      ))}
    </Screen>
  );
}
