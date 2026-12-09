import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_SETTINGS, type EarningsDTO, type Paged, type PayoutDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { peso, shortDate } from "@/lib/format";
import { useProSettings } from "@/hooks/useProSettings";
import { Button, Card, ErrorBox, KV, Pill, Row, Screen, Section, Text } from "@/components/ui";
import { palette } from "@/theme";

const PAYOUT_TONE = { requested: "warn", approved: "info", sent: "ok", failed: "bad", on_hold: "warn" } as const;

/** P5 · Earnings & cash out */
export default function Earnings() {
  const qc = useQueryClient();
  const e = useQuery({ queryKey: ["earnings"], queryFn: () => api.get<EarningsDTO>("/pro/earnings") });
  const payouts = useQuery({ queryKey: ["payouts"], queryFn: () => api.get<Paged<PayoutDTO>>("/pro/payouts", { page: 1, pageSize: 10 }) });
  const settings = useProSettings();
  const [err, setErr] = useState<string | null>(null);
  const min = DEFAULT_SETTINGS.minCashOutCents;
  const cashOut = useMutation({
    mutationFn: (amountCents: number) => api.post<PayoutDTO>("/pro/payouts", { amountCents }),
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: ["earnings"] }); void qc.invalidateQueries({ queryKey: ["payouts"] }); },
    onError: (x) => setErr(errorMessage(x)),
  });
  const avail = e.data?.availableCents ?? 0;
  const acct = settings.data?.payoutAccount;
  return (
    <Screen refreshing={e.isRefetching} onRefresh={() => { void e.refetch(); void payouts.refetch(); }}>
      <Text variant="title">Earnings</Text>
      <Card style={{ backgroundColor: palette.volt, borderColor: palette.volt }}>
        <Text variant="label" color={palette.navy}>Available to cash out</Text>
        <Text variant="display" color={palette.navy}>{peso(avail)}</Text>
        <Text variant="small" color={palette.navy}>{peso(e.data?.pendingCents ?? 0)} pending — released after customers confirm.</Text>
        {acct ? (
          <Button title={avail >= min ? `Cash out to ${acct.type === "gcash" ? "GCash" : acct.bankName} ••${acct.last4}` : `Minimum cash-out is ${peso(min)}`} disabled={avail < min} loading={cashOut.isPending}
            onPress={() => Alert.alert(`Cash out ${peso(avail)}?`, "Most payouts arrive within 1 business day.", [{ text: "Cancel", style: "cancel" }, { text: "Cash out", onPress: () => cashOut.mutate(avail) }])} />
        ) : <Button title="Add payout account" onPress={() => router.push("/pro/payout")} />}
      </Card>
      {err && <ErrorBox message={err} />}
      <Row>
        <Card style={{ flex: 1 }}><Text variant="label">Today</Text><Text variant="h2">{peso(e.data?.todayCents ?? 0)}</Text></Card>
        <Card style={{ flex: 1 }}><Text variant="label">This week</Text><Text variant="h2">{peso(e.data?.weekCents ?? 0)}</Text></Card>
      </Row>
      <Section title="Recent">
        <Card>{e.data?.jobs.length ? e.data.jobs.map((j, i) => <KV key={`${j.bookingId}-${i}`} k={`${j.code || "Job"} · ${shortDate(j.at)}`} v={peso(j.amountCents)} />) : <Text muted>Completed jobs show up here.</Text>}</Card>
      </Section>
      <Section title="Payouts">
        <Card>{payouts.data?.items.length ? payouts.data.items.map((p) => <KV key={p.id} k={`${shortDate(p.createdAt)} · ${p.method.toUpperCase()}`} v={<Row gap={2}><Text variant="bodyBold">{peso(p.amountCents)}</Text><Pill tone={PAYOUT_TONE[p.status]} label={p.status.replace("_", " ")} /></Row>} />) : <Text muted>No payouts yet.</Text>}</Card>
      </Section>
      <Text variant="small" muted>You keep {100 - DEFAULT_SETTINGS.platformFeeBps / 100}% of each job price and 100% of tips. Cash jobs: the platform fee is deducted from your balance.</Text>
    </Screen>
  );
}
