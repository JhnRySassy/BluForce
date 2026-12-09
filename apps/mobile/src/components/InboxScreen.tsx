import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { NotificationDTO, Paged } from "@bluforce/shared";
import { api } from "@/lib/api";
import { routeFor } from "@/lib/push";
import { shortDate } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { Button, Card, Empty, Row, Screen, Text } from "@/components/ui";
import { palette } from "@/theme";

/** Inbox (notifications). Also used by the Pro app. */
export function Inbox() {
  const { profile } = useAuth(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ["notifications"], queryFn: () => api.get<Paged<NotificationDTO>>("/me/notifications", { page: 1, pageSize: 50 }) });
  useRealtimeInvalidate("notifications", profile ? `user_id=eq.${profile.id}` : undefined, [["notifications"]], !!profile);
  const unread = q.data?.items.filter((n) => !n.readAt) ?? [];
  const markAll = async () => { await api.post("/me/notifications/read", { ids: unread.map((n) => n.id) }); void qc.invalidateQueries({ queryKey: ["notifications"] }); };
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Row justify="space-between"><Text variant="title">Inbox</Text>{unread.length > 0 && <Button kind="ghost" title="Mark all read" onPress={markAll} style={{ minHeight: 40 }} />}</Row>
      {q.data?.items.length === 0 && <Empty title="You’re all caught up" body="Booking updates and offers show up here." />}
      {q.data?.items.map((n) => {
        const screen = typeof n.data.screen === "string" ? routeFor(n.data.screen, n.data) : null;
        return (
          <Card key={n.id} onPress={screen ? () => router.push(screen as never) : undefined} style={!n.readAt && { borderLeftWidth: 4, borderLeftColor: palette.blue }}>
            <Row justify="space-between"><Text variant="bodyBold" style={{ flex: 1 }}>{n.title}</Text><Text variant="small" muted>{shortDate(n.createdAt)}</Text></Row>
            <Text muted>{n.body}</Text>
          </Card>
        );
      })}
    </Screen>
  );
}
