import { useState } from "react";
import { Alert, Linking as RNLinking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bookingStateMachine, type BookingDTO, type BookingStatus } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { BOOKING_STATUS_LABEL, peso, when, time } from "@/lib/format";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { bookingTone } from "@/components/status";
import { Button, Card, Chip, Divider, ErrorBox, Header, Input, KV, Loading, Notice, Pill, Row, Screen, Section, Text } from "@/components/ui";
import { palette, space } from "@/theme";

const STEPS: { status: BookingStatus[]; label: string }[] = [
  { status: ["REQUESTED", "MATCHING"], label: "Finding your pro" },
  { status: ["ACCEPTED", "RESCHEDULE_REQUESTED"], label: "Pro confirmed" },
  { status: ["EN_ROUTE"], label: "On the way" },
  { status: ["ARRIVED", "IN_PROGRESS", "EXTRA_WORK_PENDING"], label: "Working" },
  { status: ["AWAITING_CONFIRMATION", "COMPLETED", "PAID"], label: "Done" },
];

/** C7–C9 · Live booking: matching, pro on the way, start code, extra work, confirm & pay. */
export default function BookingDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const key = ["booking", id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<BookingDTO>(`/bookings/${id}`), refetchInterval: (query) => (query.state.data?.status === "MATCHING" ? 5000 : 30_000) });
  useRealtimeInvalidate("bookings", `id=eq.${id}`, [key, ["bookings"]]);
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const act = useMutation({
    mutationFn: async (fn: () => Promise<{ checkoutUrl?: string | null } | unknown>) => {
      const r = (await fn()) as { checkoutUrl?: string | null } | undefined;
      if (r && typeof r === "object" && "checkoutUrl" in r && r.checkoutUrl) await WebBrowser.openAuthSessionAsync(r.checkoutUrl, "bluforce://payment");
    },
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: key }); void qc.invalidateQueries({ queryKey: ["bookings"] }); },
    onError: (e) => setErr(errorMessage(e)),
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Screen><Header onBack={router.back} /><ErrorBox message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Screen>;
  const b = q.data;
  const stepIdx = STEPS.findIndex((s) => s.status.includes(b.status));
  const pendingExtra = b.extraWork.find((x) => x.status === "pending");
  const terminal = bookingStateMachine.isTerminal(b.status);

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Header title={b.code} onBack={() => (router.canGoBack() ? router.back() : router.replace("/bookings"))} right={b.pro && !terminal ? <Button kind="ghost" title="Chat" onPress={() => router.push(`/chat/${b.id}`)} style={{ minHeight: 40, paddingHorizontal: space(2) }} /> : undefined} />
      <Row justify="space-between"><Text variant="title" style={{ flex: 1 }}>{b.service.name}</Text><Pill tone={bookingTone(b.status)} label={BOOKING_STATUS_LABEL[b.status]} /></Row>

      {stepIdx >= 0 && (
        <Card>
          {STEPS.map((s, i) => (
            <Row key={s.label} gap={3}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: i <= stepIdx ? palette.blue : palette.line }} />
              <Text variant={i === stepIdx ? "bodyBold" : "body"} muted={i > stepIdx}>{s.label}</Text>
            </Row>
          ))}
        </Card>
      )}

      {b.status === "MATCHING" && <Notice>We’re offering your job to verified pros nearby, one at a time. This usually takes a few minutes.</Notice>}
      {b.status === "EXPIRED" && <Notice tone="warn">No pro was available this time. Any payment has been refunded.</Notice>}

      {b.startCode && ["ACCEPTED", "EN_ROUTE", "ARRIVED", "RESCHEDULE_REQUESTED"].includes(b.status) && (
        <Card style={{ backgroundColor: palette.navy, borderColor: palette.navy, alignItems: "center" }}>
          <Text variant="label" color={palette.mutDark}>Start code — give this to your pro</Text>
          <Text variant="display" color={palette.volt} style={{ letterSpacing: 8 }}>{b.startCode}</Text>
          <Text variant="small" color={palette.mutDark}>Only share it once they’re at your door.</Text>
        </Card>
      )}

      {b.pro && (
        <Card>
          <Text variant="label">Your pro</Text>
          <Row justify="space-between"><Text variant="h2">{b.pro.fullName}</Text>{b.pro.ratingAvg != null && <Text muted>★ {b.pro.ratingAvg.toFixed(1)}</Text>}</Row>
          {!terminal && <Row><Button kind="outline" title="Message" onPress={() => router.push(`/chat/${b.id}`)} style={{ flex: 1 }} /></Row>}
        </Card>
      )}

      {pendingExtra && b.status === "EXTRA_WORK_PENDING" && (
        <Card style={{ borderColor: palette.warn, borderWidth: 2 }}>
          <Text variant="label">Extra work requested</Text>
          <Text variant="bodyBold">{pendingExtra.description}</Text>
          <Text variant="h2">+{peso(pendingExtra.amountCents)}</Text>
          <Row>
            <Button kind="outline" title="Decline" style={{ flex: 1 }} onPress={() => act.mutate(() => api.post(`/bookings/${b.id}/extra-work/${pendingExtra.id}/decision`, { approve: false }))} />
            <Button title="Approve" style={{ flex: 1 }} loading={act.isPending} onPress={() => act.mutate(() => api.post(`/bookings/${b.id}/extra-work/${pendingExtra.id}/decision`, { approve: true }))} />
          </Row>
        </Card>
      )}

      {b.status === "AWAITING_CONFIRMATION" && (
        <Card style={{ borderColor: palette.blue, borderWidth: 2 }}>
          <Text variant="h2">Is the job done?</Text>
          <Text muted>Confirm to release payment to your pro. If something’s wrong, report it and we’ll hold the payment.</Text>
          <Button title={b.paymentMethod === "cash" ? "Confirm — I paid in cash" : "Confirm job is done"} loading={act.isPending} onPress={() => act.mutate(async () => { await api.post(`/bookings/${b.id}/confirm`); router.push(`/rate/${b.id}`); })} />
          <Button kind="ghost" title="Report a problem" onPress={() => router.push({ pathname: "/report/[id]", params: { id: b.id } })} />
        </Card>
      )}

      {(b.status === "COMPLETED" || b.status === "PAID") && <Button kind="accent" title="Rate your pro" onPress={() => router.push(`/rate/${b.id}`)} />}

      <Section title="Details">
        <Card>
          <KV k="When" v={when(b.scheduledAt)} />
          <KV k="Where" v={`${b.address.label} · ${b.address.city}`} />
          <Text muted>{b.description}</Text>
          {b.reschedule?.status === "pending" && <Notice tone="warn">New time requested: {when(b.reschedule.proposedAt)}</Notice>}
        </Card>
      </Section>

      <Section title="Payment">
        <Card>
          <KV k="Job" v={peso(b.price.jobPriceCents)} /><KV k="Service fee" v={peso(b.price.serviceFeeCents)} />
          {b.price.discountCents > 0 && <KV k="Promo" v={`−${peso(b.price.discountCents)}`} />}
          {b.price.creditsAppliedCents > 0 && <KV k="Credits" v={`−${peso(b.price.creditsAppliedCents)}`} />}
          {b.extraWork.filter((x) => x.status === "approved").map((x) => <KV key={x.id} k={x.description} v={peso(x.amountCents)} />)}
          <Divider /><KV strong k="Total" v={peso(b.price.totalCents)} />
          <Text variant="small" muted>{b.paymentMethod.toUpperCase()} · {b.paymentStatus ?? "pending"}</Text>
        </Card>
      </Section>

      {b.events.length > 0 && (
        <Section title="Activity">
          <Card>{[...b.events].reverse().map((e, i) => <KV key={i} k={BOOKING_STATUS_LABEL[e.toStatus]} v={<Text variant="small" muted>{time(e.at)}</Text>} />)}</Card>
        </Section>
      )}

      {err && <ErrorBox message={err} />}

      {bookingStateMachine.customerCanCancel(b.status) && (cancelReason === null ? (
        <Button kind="danger" title="Cancel booking" onPress={() => setCancelReason("")} />
      ) : (
        <Card>
          <Text variant="bodyBold">Why are you cancelling?</Text>
          <Row gap={2} style={{ flexWrap: "wrap" }}>{["Changed my plans", "Found another provider", "Took too long", "Booked by mistake"].map((r) => <Chip key={r} label={r} selected={cancelReason === r} onPress={() => setCancelReason(r)} />)}</Row>
          <Input placeholder="Or tell us more" value={cancelReason} onChangeText={setCancelReason} />
          {["EN_ROUTE", "ARRIVED"].includes(b.status) && <Notice tone="warn">Your pro is already on the way, so a late-cancellation fee may apply.</Notice>}
          <Row><Button kind="outline" title="Keep booking" style={{ flex: 1 }} onPress={() => setCancelReason(null)} />
            <Button kind="danger" title="Cancel" style={{ flex: 1 }} disabled={cancelReason.trim().length < 3} loading={act.isPending}
              onPress={() => Alert.alert("Cancel this booking?", undefined, [{ text: "No", style: "cancel" }, { text: "Yes, cancel", style: "destructive", onPress: () => act.mutate(() => api.post(`/bookings/${b.id}/cancel`, { reason: cancelReason.trim() })) }])} /></Row>
        </Card>
      ))}
      {!terminal && <Button kind="ghost" title="Safety or emergency? Call 911" onPress={() => RNLinking.openURL("tel:911")} />}
    </Screen>
  );
}
