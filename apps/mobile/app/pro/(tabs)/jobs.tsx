import { useState } from "react";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { BookingDTO, Paged } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { BOOKING_STATUS_LABEL, peso, when } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { bookingTone } from "@/components/status";
import { Card, Chip, Empty, ErrorBox, Pill, Row, Screen, Text } from "@/components/ui";

type Scope = "active" | "upcoming" | "past";
/** P3 · My jobs */
export default function Jobs() {
  const { profile } = useAuth();
  const [scope, setScope] = useState<Scope>("active");
  const q = useQuery({ queryKey: ["jobs", scope], queryFn: () => api.get<Paged<BookingDTO>>("/pro/jobs", { scope, page: 1, pageSize: 50 }) });
  useRealtimeInvalidate("bookings", profile ? `pro_id=eq.${profile.id}` : undefined, [["jobs"]], !!profile);
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Text variant="title">Jobs</Text>
      <Row gap={2}>{(["active", "upcoming", "past"] as Scope[]).map((s) => <Chip key={s} label={s[0]!.toUpperCase() + s.slice(1)} selected={scope === s} onPress={() => setScope(s)} />)}</Row>
      {q.error && <ErrorBox message={errorMessage(q.error)} onRetry={() => q.refetch()} />}
      {q.data?.items.length === 0 && <Empty title={`No ${scope} jobs`} />}
      {q.data?.items.map((b) => (
        <Card key={b.id} onPress={() => router.push(`/pro/job/${b.id}`)}>
          <Row justify="space-between"><Text variant="bodyBold" style={{ flex: 1 }}>{b.service.name}</Text><Pill tone={bookingTone(b.status)} label={BOOKING_STATUS_LABEL[b.status]} /></Row>
          <Text variant="small" muted>{b.code} · {when(b.scheduledAt ?? b.createdAt)}</Text>
          <Row justify="space-between"><Text muted>{b.customer.fullName} · {b.address.city}</Text><Text variant="bodyBold">{peso(b.price.proEarningsCents)}</Text></Row>
        </Card>
      ))}
    </Screen>
  );
}
