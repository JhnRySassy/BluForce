import { useState } from "react";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { BookingDTO, Paged } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { BOOKING_STATUS_LABEL, peso, when } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { bookingTone } from "@/components/status";
import { Button, Card, Chip, Empty, ErrorBox, Pill, Row, Screen, Text } from "@/components/ui";

/** C13 · My bookings */
export default function Bookings() {
  const { profile } = useAuth();
  const [scope, setScope] = useState<"active" | "past">("active");
  const q = useQuery({ queryKey: ["bookings", scope], queryFn: () => api.get<Paged<BookingDTO>>("/bookings", { scope, page: 1, pageSize: 50 }) });
  useRealtimeInvalidate("bookings", profile ? `customer_id=eq.${profile.id}` : undefined, [["bookings"]], !!profile);
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Text variant="title">Bookings</Text>
      <Row gap={2}><Chip label="Active" selected={scope === "active"} onPress={() => setScope("active")} /><Chip label="Past" selected={scope === "past"} onPress={() => setScope("past")} /></Row>
      {q.error && <ErrorBox message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.data?.items.length === 0 && <Empty title={scope === "active" ? "No active bookings" : "No past bookings"} action={scope === "active" ? <Button title="Book a service" onPress={() => router.push("/")} /> : undefined} />}
      {q.data?.items.map((b) => (
        <Card key={b.id} onPress={() => router.push(`/booking/${b.id}`)}>
          <Row justify="space-between"><Text variant="bodyBold" style={{ flex: 1 }}>{b.service.name}</Text><Pill tone={bookingTone(b.status)} label={BOOKING_STATUS_LABEL[b.status]} /></Row>
          <Text variant="small" muted>{b.code} · {when(b.scheduledAt ?? b.createdAt)}</Text>
          <Row justify="space-between"><Text muted>{b.pro?.fullName ?? "Finding a pro"}</Text><Text variant="bodyBold">{peso(b.price.totalCents)}</Text></Row>
        </Card>
      ))}
    </Screen>
  );
}
