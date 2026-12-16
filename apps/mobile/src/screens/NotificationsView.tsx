import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { NotificationDTO } from "@bluforce/shared";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { account } from "@/services";
import { shortDate, time } from "@/lib/format";
import { hrefOf, isToday, lookOf, type NotifGroup } from "@/lib/notificationStyle";
import { Card, Chip, Empty, Lbl, Screen, T, Tap, Top, useDark } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I5 · Notifications (customer) and P2b · Notifications (pro). */
export function NotificationsView({ filters, fallback }: { filters: ("All" | NotifGroup)[]; fallback: string }) {
  const dark = useDark();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const [f, setF] = useState<(typeof filters)[number]>("All");
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => account.notifications(100) });
  useRealtimeInvalidate("notifications", profile ? `user_id=eq.${profile.id}` : undefined, [["notifications"]], !!profile);
  const readAll = useMutation({ mutationFn: () => account.markRead(), onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }) });
  const items = (q.data?.items ?? []).filter((n) => f === "All" || lookOf(n).group === f);
  const today = items.filter((n) => isToday(n.createdAt)), earlier = items.filter((n) => !isToday(n.createdAt));
  const open = (n: NotificationDTO) => { const h = hrefOf(n); if (!n.readAt) void account.markRead([n.id]).then(() => qc.invalidateQueries({ queryKey: ["notifications"] })); if (h) router.push(h); };
  const row = (n: NotificationDTO) => {
    const look = lookOf(n);
    return (
      <Card key={n.id} onPress={() => open(n)} style={{ flexDirection: "row", gap: 14, alignItems: "flex-start", padding: 16 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: look.bg, alignItems: "center", justifyContent: "center" }}><Icon name={look.icon} size={22} color={look.fg} /></View>
        <View style={{ flex: 1, gap: 3 }}>
          <T s={15} w={700}>{n.title}</T>
          <T s={13} lh={1.5} c={dark ? C.pm : C.slate}>{n.body}</T>
          <T s={12} w={700} c={C.plbl}>{isToday(n.createdAt) ? time(n.createdAt) : shortDate(n.createdAt)}</T>
        </View>
        {!n.readAt && <View accessibilityLabel="Unread" style={{ width: 10, height: 10, borderRadius: 99, backgroundColor: dark ? C.volt : C.blue }} />}
      </Card>
    );
  };
  return (
    <Screen pad={[20, 20, 32]} gap={18} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Top fallback={fallback} right={<Tap onPress={() => readAll.mutate()} style={{ minHeight: 44, justifyContent: "center" }}><T s={13} w={800} c={dark ? C.volt : C.blue}>Mark all read</T></Tap>}>
        <T d s={26} flex>Notifications</T>
      </Top>
      {filters.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
          {filters.map((x) => <Chip key={x} label={x} on={f === x} onPress={() => setF(x)} />)}
        </ScrollView>
      )}
      {items.length === 0 && !q.isLoading && <Empty icon="bell" title="You’re all caught up" body="New updates will show up here." />}
      {today.length > 0 && <Lbl>Today</Lbl>}
      {today.map(row)}
      {earlier.length > 0 && <Lbl style={{ marginTop: 6 }}>Earlier</Lbl>}
      {earlier.map(row)}
    </Screen>
  );
}
