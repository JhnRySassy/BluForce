import { useState } from "react";
import { Alert, Image, Linking, Platform, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BookingDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { BOOKING_STATUS_LABEL, peso, when } from "@/lib/format";
import { pickImage, uploadToSignedUrl, type PickedImage } from "@/lib/uploads";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { bookingTone } from "@/components/status";
import { Button, Card, Chip, CodeInput, ErrorBox, Header, Input, KV, Loading, Notice, Pill, Row, Screen, Section, Text } from "@/components/ui";
import { palette, radius, space } from "@/theme";

/** P4 · Active job: on the way → arrived → start code → extra work → complete with photos. */
export default function Job() {
  const { id } = useLocalSearchParams<{ id: string }>(); const qc = useQueryClient();
  const key = ["job", id];
  const q = useQuery({ queryKey: key, queryFn: () => api.get<BookingDTO>(`/pro/jobs/${id}`) });
  useRealtimeInvalidate("bookings", `id=eq.${id}`, [key, ["jobs"]]);
  const [code, setCode] = useState(""); const [extra, setExtra] = useState<{ d: string; a: string } | null>(null);
  const [photos, setPhotos] = useState<PickedImage[]>([]); const [cancelReason, setCancelReason] = useState<string | null>(null);
  const [rating, setRating] = useState(0); const [err, setErr] = useState<string | null>(null);

  const act = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: key }); void qc.invalidateQueries({ queryKey: ["jobs"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); },
    onError: (e) => setErr(errorMessage(e)),
  });

  if (q.isLoading) return <Loading />;
  if (!q.data) return <Screen><Header onBack={router.back} /><ErrorBox message={errorMessage(q.error)} onRetry={() => q.refetch()} /></Screen>;
  const b = q.data;
  const post = (path: string, body?: unknown) => act.mutate(() => api.post(`/pro/jobs/${b.id}${path}`, body));
  const openMaps = () => {
    const { lat, lng } = b.address;
    const url = Platform.OS === "ios" ? `maps://?daddr=${lat},${lng}` : `google.navigation:q=${lat},${lng}`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`));
  };
  async function complete() {
    const paths: string[] = [];
    for (const p of photos) {
      const signed = await api.post<{ path: string; token: string }>("/pro/jobs/photos/upload-url", { fileName: p.fileName });
      paths.push(await uploadToSignedUrl("job-photos", signed, p));
    }
    await api.post(`/pro/jobs/${b.id}/complete`, { afterPhotoPaths: paths, checklist: [] });
  }
  const live = ["ACCEPTED", "RESCHEDULE_REQUESTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS", "EXTRA_WORK_PENDING"].includes(b.status);

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Header title={b.code} onBack={router.back} right={live ? <Button kind="ghost" title="Chat" onPress={() => router.push(`/pro/chat/${b.id}`)} style={{ minHeight: 40, paddingHorizontal: space(2) }} /> : undefined} />
      <Row justify="space-between"><Text variant="title" style={{ flex: 1 }}>{b.service.name}</Text><Pill tone={bookingTone(b.status)} label={BOOKING_STATUS_LABEL[b.status]} /></Row>
      <Card>
        <KV k="Customer" v={b.customer.fullName ?? "—"} />
        <KV k="When" v={when(b.scheduledAt)} />
        <Text variant="bodyBold">{b.address.line1}, {b.address.city}</Text>
        <Text muted>{b.description}</Text>
        {live && <Row><Button kind="outline" title="Directions" onPress={openMaps} style={{ flex: 1 }} /><Button kind="outline" title="Message" onPress={() => router.push(`/pro/chat/${b.id}`)} style={{ flex: 1 }} /></Row>}
      </Card>

      {b.reschedule?.status === "pending" && b.status === "RESCHEDULE_REQUESTED" && (
        <Card style={{ borderColor: palette.volt, borderWidth: 2 }}>
          <Text variant="label">Customer asked for a new time</Text><Text variant="h2">{when(b.reschedule.proposedAt)}</Text>
          <Row><Button kind="outline" title="Can’t make it" style={{ flex: 1 }} onPress={() => post("/reschedule/decision", { accept: false })} /><Button kind="accent" title="Accept" style={{ flex: 1 }} onPress={() => post("/reschedule/decision", { accept: true })} /></Row>
        </Card>
      )}

      {b.status === "ACCEPTED" && <Button kind="accent" title="I’m on my way" loading={act.isPending} onPress={() => post("/en-route")} />}
      {b.status === "EN_ROUTE" && <Button kind="accent" title="I’ve arrived" loading={act.isPending} onPress={() => post("/arrive")} />}
      {b.status === "ARRIVED" && (
        <Card>
          <Text variant="h2">Enter the start code</Text>
          <Text muted>Ask the customer for the 4-digit code in their app.</Text>
          <CodeInput value={code} onChange={setCode} length={4} />
          <Button kind="accent" title="Start job" disabled={code.length !== 4} loading={act.isPending} onPress={() => post("/start", { startCode: code })} />
        </Card>
      )}

      {b.status === "IN_PROGRESS" && (
        <>
          {extra ? (
            <Card>
              <Text variant="h2">Request extra work</Text>
              <Input label="What needs to be done" value={extra.d} onChangeText={(d) => setExtra({ ...extra, d })} />
              <Input label="Price (₱)" keyboardType="decimal-pad" value={extra.a} onChangeText={(a) => setExtra({ ...extra, a })} hint="The customer must approve before you start." />
              <Row><Button kind="outline" title="Cancel" style={{ flex: 1 }} onPress={() => setExtra(null)} />
                <Button kind="accent" title="Send request" style={{ flex: 1 }} disabled={extra.d.trim().length < 3 || !(Number(extra.a) >= 1)} onPress={() => { post("/extra-work", { description: extra.d.trim(), amountCents: Math.round(Number(extra.a) * 100) }); setExtra(null); }} /></Row>
            </Card>
          ) : <Button kind="outline" title="Request extra work" onPress={() => setExtra({ d: "", a: "" })} />}
          <Card>
            <Text variant="h2">Finish the job</Text>
            <Text muted>Add clear after-photos of the completed work.</Text>
            <Row gap={2} style={{ flexWrap: "wrap" }}>{photos.map((p) => <Image key={p.uri} source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: radius.sm }} />)}</Row>
            <Button kind="outline" title="Take after-photo" disabled={photos.length >= 6} onPress={async () => { try { const p = await pickImage("camera"); if (p) setPhotos([...photos, p]); } catch (e) { setErr(errorMessage(e)); } }} />
            <Button kind="accent" title="Mark job complete" disabled={!photos.length} loading={act.isPending} onPress={() => act.mutate(complete)} />
          </Card>
        </>
      )}
      {b.status === "EXTRA_WORK_PENDING" && <Notice tone="warn">Waiting for the customer to approve the extra work.</Notice>}
      {b.status === "AWAITING_CONFIRMATION" && <Notice>Waiting for the customer to confirm. Payments auto-confirm after 24 hours if there’s no issue.{b.paymentMethod === "cash" ? ` Collect ${peso(b.price.totalCents)} in cash.` : ""}</Notice>}

      {(b.status === "COMPLETED" || b.status === "PAID") && (
        <Card>
          <Text variant="h2">Rate the customer</Text>
          <Row gap={2}>{[1, 2, 3, 4, 5].map((n) => <Chip key={n} label={`${n}★`} selected={rating === n} onPress={() => setRating(n)} />)}</Row>
          <Button kind="accent" title="Submit rating" disabled={!rating} loading={act.isPending} onPress={() => post("/rate-customer", { rating })} />
        </Card>
      )}

      <Section title="Your earnings">
        <Card>
          <KV k="Job price" v={peso(b.price.jobPriceCents)} />
          {b.extraWork.filter((x) => x.status === "approved").map((x) => <KV key={x.id} k={x.description} v={peso(x.amountCents)} />)}
          <KV strong k="You earn" v={<Text variant="h2" color={palette.volt}>{peso(b.price.proEarningsCents)}</Text>} />
          <Text variant="small" muted>Payment: {b.paymentMethod.toUpperCase()}</Text>
        </Card>
      </Section>

      {err && <ErrorBox message={err} />}

      {["ACCEPTED", "EN_ROUTE", "RESCHEDULE_REQUESTED"].includes(b.status) && (cancelReason === null
        ? <Button kind="danger" title="I can’t do this job" onPress={() => setCancelReason("")} />
        : (
          <Card>
            <Text variant="bodyBold">Why can’t you make it?</Text>
            <Input value={cancelReason} onChangeText={setCancelReason} placeholder="Emergency, vehicle problem…" />
            <Notice tone="warn">The job goes back to matching. Frequent cancellations lower your score.</Notice>
            <Row><Button kind="outline" title="Keep job" style={{ flex: 1 }} onPress={() => setCancelReason(null)} />
              <Button kind="danger" title="Release job" style={{ flex: 1 }} disabled={cancelReason.trim().length < 3}
                onPress={() => Alert.alert("Release this job?", undefined, [{ text: "No", style: "cancel" }, { text: "Release", style: "destructive", onPress: () => act.mutate(async () => { await api.post(`/pro/jobs/${b.id}/cancel`, { reason: cancelReason.trim() }); router.back(); }) }])} /></Row>
          </Card>
        ))}
      {live && <Button kind="ghost" title="Report a safety issue" onPress={() => act.mutate(() => api.post(`/bookings/${b.id}/reports`, { type: "safety", reason: "Pro safety concern", details: "Reported from the job screen. Please contact me." }).then(() => Alert.alert("Report sent", "Our team will contact you right away. If you’re in danger, call 911.")))} />}
      <View style={{ height: space(4) }} />
    </Screen>
  );
}
