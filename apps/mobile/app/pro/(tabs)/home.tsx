import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OfferDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { peso, when, shortDate } from "@/lib/format";
import { currentPosition } from "@/hooks/useLocation";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useAuth } from "@/providers/AuthProvider";
import { Button, Card, Empty, ErrorBox, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { palette, space } from "@/theme";

interface Dashboard {
  isOnline: boolean; verificationStatus: string; suspendedUntil: string | null; suspensionReason: string | null;
  todayEarningsCents: number; ratingAvg: number; ratingCount: number; completedJobs: number; acceptanceRate: number | null;
  availableBalanceCents: number; upcomingCount: number;
}

function Countdown({ until }: { until: string }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.round((new Date(until).getTime() - now) / 1000));
  return <Text variant="h2" color={s <= 10 ? palette.bad : palette.volt}>{s}s</Text>;
}

/** P2 · Pro home: go online, see offers (60-second window), today’s stats. */
export default function ProHome() {
  const { profile } = useAuth(); const qc = useQueryClient();
  const dash = useQuery({ queryKey: ["pro-dashboard"], queryFn: () => api.get<Dashboard>("/pro/dashboard") });
  const offers = useQuery({ queryKey: ["offers"], queryFn: () => api.get<OfferDTO[]>("/pro/offers"), refetchInterval: dash.data?.isOnline ? 10_000 : false });
  useRealtimeInvalidate("booking_offers", profile ? `pro_id=eq.${profile.id}` : undefined, [["offers"]], !!profile);
  const [err, setErr] = useState<string | null>(null);

  const status = useMutation({
    mutationFn: async (online: boolean) => {
      const pos = online ? await currentPosition() : null;
      if (online && !pos) throw new Error("Turn on location so we can send you nearby jobs.");
      return api.patch("/pro/status", { online, ...(pos ?? {}) });
    },
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); void qc.invalidateQueries({ queryKey: ["offers"] }); },
    onError: (e) => setErr(errorMessage(e)),
  });
  // Keep location fresh while online so matching uses the right distance.
  useEffect(() => {
    if (!dash.data?.isOnline) return;
    const t = setInterval(async () => { const pos = await currentPosition().catch(() => null); if (pos) await api.patch("/pro/status", { online: true, ...pos }).catch(() => undefined); }, 120_000);
    return () => clearInterval(t);
  }, [dash.data?.isOnline]);

  const respond = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => (accept ? api.post<{ id: string }>(`/pro/offers/${id}/accept`) : api.post(`/pro/offers/${id}/decline`)),
    onSuccess: (res, v) => {
      void qc.invalidateQueries({ queryKey: ["offers"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); void qc.invalidateQueries({ queryKey: ["jobs"] });
      const offer = offers.data?.find((o) => o.id === v.id);
      if (v.accept && offer) router.push(`/pro/job/${(res as { id?: string } | undefined)?.id ?? offer.bookingId}`);
    },
    onError: (e) => { setErr(errorMessage(e)); void qc.invalidateQueries({ queryKey: ["offers"] }); },
  });

  const d = dash.data;
  const suspended = d?.suspendedUntil && new Date(d.suspendedUntil) > new Date();
  return (
    <Screen refreshing={dash.isRefetching} onRefresh={() => { void dash.refetch(); void offers.refetch(); }}>
      <Text variant="label">Hi {profile?.fullName?.split(" ")[0]}</Text>
      {suspended ? (
        <Notice tone="bad">Your account is paused until {shortDate(d!.suspendedUntil!)}. {d!.suspensionReason}</Notice>
      ) : (
        <Card style={{ backgroundColor: d?.isOnline ? palette.volt : palette.navy2 }}>
          <Row justify="space-between">
            <View style={{ flex: 1 }}>
              <Text variant="title" color={d?.isOnline ? palette.navy : palette.white}>{d?.isOnline ? "You’re online" : "You’re offline"}</Text>
              <Text color={d?.isOnline ? palette.navy : palette.mutDark}>{d?.isOnline ? "Job offers will appear here." : "Go online to receive job offers."}</Text>
            </View>
            <Switch accessibilityLabel="Online" value={!!d?.isOnline} disabled={status.isPending || !d} onValueChange={(v) => status.mutate(v)} trackColor={{ true: palette.navy, false: palette.navy3 }} thumbColor={palette.white} />
          </Row>
        </Card>
      )}
      {err && <ErrorBox message={err} />}

      {offers.data && offers.data.length > 0 && (
        <Section title="New job offers">
          {offers.data.map((o) => (
            <Card key={o.id} style={{ borderColor: palette.volt, borderWidth: 2 }}>
              <Row justify="space-between"><Text variant="label">{o.booking.code}</Text><Countdown until={o.expiresAt} /></Row>
              <Text variant="h2">{o.booking.service.name}{o.booking.quantity > 1 ? ` × ${o.booking.quantity}` : ""}</Text>
              <Text muted>{o.booking.address.city}{o.booking.distanceKm != null ? ` · ${o.booking.distanceKm.toFixed(1)} km away` : ""} · {when(o.booking.scheduledAt)}</Text>
              <Text numberOfLines={3}>{o.booking.description}</Text>
              <Row justify="space-between"><Text muted>You earn</Text><Text variant="title" color={palette.volt}>{peso(o.booking.proEarningsCents)}</Text></Row>
              <Row>
                <Button kind="outline" title="Decline" style={{ flex: 1 }} disabled={respond.isPending} onPress={() => respond.mutate({ id: o.id, accept: false })} />
                <Button kind="accent" title="Accept" style={{ flex: 1 }} loading={respond.isPending && respond.variables?.id === o.id && respond.variables.accept} onPress={() => respond.mutate({ id: o.id, accept: true })} />
              </Row>
            </Card>
          ))}
        </Section>
      )}
      {d?.isOnline && offers.data?.length === 0 && <Empty title="Waiting for jobs" body="Stay online. We’ll send a notification when a job comes in." />}

      {d && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(3) }}>
          {[["Today", peso(d.todayEarningsCents)], ["Available", peso(d.availableBalanceCents)], ["Rating", d.ratingCount ? `★ ${d.ratingAvg.toFixed(1)}` : "New"], ["Acceptance", d.acceptanceRate == null ? "—" : `${d.acceptanceRate}%`]].map(([k, v]) => (
            <Card key={k} style={{ flexBasis: "47%", flexGrow: 1 }}><Text variant="label">{k}</Text><Text variant="h2">{v}</Text></Card>
          ))}
        </View>
      )}
      {d && d.upcomingCount > 0 && <Button kind="outline" title={`${d.upcomingCount} upcoming job(s)`} onPress={() => router.push("/pro/jobs")} />}
    </Screen>
  );
}
