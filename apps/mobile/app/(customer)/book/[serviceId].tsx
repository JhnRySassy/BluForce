import { useEffect, useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image, Pressable, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useQuery } from "@tanstack/react-query";
import type { AddressDTO, BookingDTO, PriceDTO, ServiceDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { peso } from "@/lib/format";
import { pickImage, uploadToSignedUrl, type PickedImage } from "@/lib/uploads";
import { Button, Card, Chip, Divider, ErrorBox, Header, Input, KV, ListItem, Notice, Row, Screen, Section, Text } from "@/components/ui";
import { palette, radius, space } from "@/theme";

type Method = "gcash" | "card" | "paymaya" | "cash";
const METHODS: { value: Method; label: string }[] = [{ value: "gcash", label: "GCash" }, { value: "card", label: "Card" }, { value: "paymaya", label: "Maya" }, { value: "cash", label: "Cash after job" }];
const SLOTS = ["08:00", "10:00", "13:00", "15:00", "17:00"];

function nextDays(n: number) { return Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(0, 0, 0, 0); return d; }); }

/** C3–C6 · Book: describe the job → address → schedule → pay. */
export default function Book() {
  const { serviceId, proId, proName } = useLocalSearchParams<{ serviceId: string; proId?: string; proName?: string }>();
  const svc = useQuery({ queryKey: ["service", serviceId], queryFn: () => api.get<ServiceDTO>(`/catalog/services/${serviceId}`) });
  const addresses = useQuery({ queryKey: ["addresses"], queryFn: () => api.get<AddressDTO[]>("/me/addresses") });
  const [step, setStep] = useState(0);
  const [description, setDescription] = useState(""); const [quantity, setQuantity] = useState(1); const [photos, setPhotos] = useState<PickedImage[]>([]);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [asap, setAsap] = useState(true); const [day, setDay] = useState(0); const [slot, setSlot] = useState(SLOTS[0]!);
  const [method, setMethod] = useState<Method>("gcash"); const [promo, setPromo] = useState(""); const [appliedPromo, setAppliedPromo] = useState<string | undefined>();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const days = useMemo(() => nextDays(7), []);

  useEffect(() => { if (!addressId && addresses.data?.length) setAddressId((addresses.data.find((a) => a.isDefault) ?? addresses.data[0])!.id); }, [addresses.data, addressId]);

  const quote = useQuery({
    queryKey: ["quote", serviceId, proId, quantity, appliedPromo], enabled: step === 3,
    queryFn: () => api.post<PriceDTO>("/bookings/quote", { serviceId, proId, quantity, promoCode: appliedPromo, useCredits: true }),
  });

  const scheduledAt = useMemo(() => {
    if (asap) return undefined;
    const d = new Date(days[day]!); const [h, m] = slot.split(":").map(Number); d.setHours(h!, m!, 0, 0); return d.toISOString();
  }, [asap, day, slot, days]);

  async function addPhoto(source: "camera" | "library") {
    try { const p = await pickImage(source); if (p) setPhotos((x) => [...x, p].slice(0, 6)); } catch (e) { setErr(errorMessage(e)); }
  }

  async function confirm() {
    if (!addressId) return;
    setBusy(true); setErr(null);
    try {
      const photoPaths: string[] = [];
      for (const p of photos) {
        const signed = await api.post<{ path: string; token: string }>("/bookings/photos/upload-url", { fileName: p.fileName });
        photoPaths.push(await uploadToSignedUrl("job-photos", signed, p));
      }
      const res = await api.post<{ booking: BookingDTO; checkoutUrl: string | null }>("/bookings", {
        serviceId, proId, quantity, promoCode: appliedPromo, useCredits: true, addressId, description: description.trim(), photoPaths, scheduledAt, paymentMethod: method,
      });
      if (res.checkoutUrl) await WebBrowser.openAuthSessionAsync(res.checkoutUrl, "bluforce://payment");
      router.replace(`/booking/${res.booking.id}`);
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }

  const canNext = [description.trim().length >= 5, !!addressId, true, !!quote.data][step];
  const titles = ["Describe the job", "Where?", "When?", "Review & pay"];
  return (
    <Screen footer={
      step < 3 ? <Button title="Continue" disabled={!canNext} onPress={() => setStep(step + 1)} />
        : <Button title={method === "cash" ? "Confirm booking" : `Pay ${quote.data ? peso(quote.data.totalCents) : ""}`} loading={busy} disabled={!quote.data} onPress={confirm} />
    }>
      <Header title={svc.data?.name} onBack={() => (step ? setStep(step - 1) : router.back())} right={<Text variant="small" muted>{step + 1}/4</Text>} />
      <Text variant="title">{titles[step]}</Text>
      {proName ? <Notice>Requesting {proName}. If they can’t take it, we’ll offer it to the next best pro.</Notice> : null}

      {step === 0 && (
        <>
          <Input label="What’s the problem?" multiline value={description} onChangeText={setDescription} placeholder="e.g. Split-type aircon in bedroom, not cold, dripping water." maxLength={1000} />
          {svc.data?.priceUnit === "unit" && (
            <Row justify="space-between"><Text variant="bodyBold">How many units?</Text>
              <Row><Button kind="outline" title="−" onPress={() => setQuantity(Math.max(1, quantity - 1))} style={{ minHeight: 40, width: 44, paddingHorizontal: 0 }} /><Text variant="h2">{quantity}</Text><Button kind="outline" title="+" onPress={() => setQuantity(Math.min(20, quantity + 1))} style={{ minHeight: 40, width: 44, paddingHorizontal: 0 }} /></Row>
            </Row>
          )}
          <Section title="Photos (optional)">
            <Row gap={2} style={{ flexWrap: "wrap" }}>
              {photos.map((p, i) => (
                <Pressable key={p.uri} accessibilityLabel="Remove photo" onPress={() => setPhotos(photos.filter((_, j) => j !== i))}>
                  <Image source={{ uri: p.uri }} style={{ width: 76, height: 76, borderRadius: radius.sm }} />
                </Pressable>
              ))}
            </Row>
            <Row><Button kind="outline" title="Take photo" onPress={() => addPhoto("camera")} style={{ flex: 1 }} /><Button kind="outline" title="Choose" onPress={() => addPhoto("library")} style={{ flex: 1 }} /></Row>
          </Section>
        </>
      )}

      {step === 1 && (
        <>
          {addresses.data?.map((a) => (
            <Card key={a.id} onPress={() => setAddressId(a.id)} style={addressId === a.id && { borderColor: palette.blue, borderWidth: 2 }}>
              <Text variant="bodyBold">{a.label}</Text><Text muted>{a.line1}, {a.city}</Text>
            </Card>
          ))}
          <Button kind="outline" title="Add an address" onPress={() => router.push("/address-new")} />
        </>
      )}

      {step === 2 && (
        <>
          <Row gap={2}><Chip label="As soon as possible" selected={asap} onPress={() => setAsap(true)} /><Chip label="Schedule" selected={!asap} onPress={() => setAsap(false)} /></Row>
          {!asap && (
            <>
              <Text variant="label">Day</Text>
              <Row gap={2} style={{ flexWrap: "wrap" }}>{days.map((d, i) => <Chip key={i} label={i === 0 ? "Today" : d.toLocaleDateString("en-PH", { weekday: "short", day: "numeric" })} selected={day === i} onPress={() => setDay(i)} />)}</Row>
              <Text variant="label">Time</Text>
              <Row gap={2} style={{ flexWrap: "wrap" }}>{SLOTS.map((s) => {
                const past = day === 0 && Number(s.slice(0, 2)) <= new Date().getHours() + 1;
                return <Chip key={s} label={new Date(`2000-01-01T${s}`).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" })} selected={slot === s && !past} onPress={() => !past && setSlot(s)} />;
              })}</Row>
            </>
          )}
        </>
      )}

      {step === 3 && (
        <>
          <Section title="Payment">
            <Card style={{ paddingVertical: space(1) }}>
              {METHODS.map((m, i) => (
                <View key={m.value} style={i ? { borderTopWidth: 1, borderColor: palette.line } : undefined}>
                  <ListItem title={m.label} onPress={() => setMethod(m.value)} right={<View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: palette.navy, backgroundColor: method === m.value ? palette.navy : "transparent" }} />} />
                </View>
              ))}
            </Card>
            {method !== "cash" && <Text variant="small" muted>Your payment is held by BLUFORCE and released to the pro only after you confirm the job is done.</Text>}
          </Section>
          <Row><View style={{ flex: 1 }}><Input placeholder="Promo code" autoCapitalize="characters" value={promo} onChangeText={setPromo} /></View><Button kind="outline" title="Apply" disabled={!promo.trim()} onPress={() => setAppliedPromo(promo.trim().toUpperCase())} /></Row>
          {quote.error && <ErrorBox message={errorMessage(quote.error)} onRetry={() => { setAppliedPromo(undefined); setPromo(""); }} />}
          {quote.data && (
            <Card>
              <KV k="Job" v={peso(quote.data.jobPriceCents)} /><KV k="Service fee" v={peso(quote.data.serviceFeeCents)} />
              {quote.data.discountCents > 0 && <KV k={`Promo ${appliedPromo ?? ""}`} v={`−${peso(quote.data.discountCents)}`} />}
              {quote.data.creditsAppliedCents > 0 && <KV k="Credits" v={`−${peso(quote.data.creditsAppliedCents)}`} />}
              <Divider /><KV strong k="Total" v={peso(quote.data.totalCents)} />
            </Card>
          )}
          <Text variant="small" muted>Free cancellation until a pro is on the way. Extra work always needs your approval first.</Text>
        </>
      )}
      {err && <ErrorBox message={err} />}
    </Screen>
  );
}
