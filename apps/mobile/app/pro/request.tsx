import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import Svg, { Circle as SvgCircle } from "react-native-svg";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { OfferDTO } from "@bluforce/shared";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useOffers } from "@/hooks/usePro";
import { clock, km, pesoWhole, shortName, when } from "@/lib/format";
import { Btn, Card, Chip, Circle, ErrorNote, Lbl, Loading, Row, Screen, Sheet, T } from "@/design/kit";
import { Disc } from "@/design/pro";
import { C } from "@/design/tokens";

const WINDOW = 60;
const REASONS = ["Too far", "Not my skill", "Not available", "Something else"];

/** P3 · New request with a 60-second countdown (BF-T-Request), P3a decline sheet (BF-T-Decline), P3b expired (BF-T-Expired). */
export default function Request() {
  const qc = useQueryClient();
  const q = useOffers();
  const [cur, setCur] = useState<OfferDTO | null>(null);
  const [expired, setExpired] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [declining, setDeclining] = useState(false); const [reason, setReason] = useState(REASONS[0]!);
  const gone = useRef(new Set<string>());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  // Take the next live offer; if the one on screen disappears (taken/expired), show P3b.
  useEffect(() => {
    if (!q.data) return;
    if (cur && !q.data.some((o) => o.id === cur.id)) { gone.current.add(cur.id); setCur(null); setExpired(true); return; }
    if (!cur && !expired) { const next = q.data.find((o) => !gone.current.has(o.id) && new Date(o.expiresAt).getTime() > Date.now()); if (next) setCur(next); }
  }, [q.data, cur, expired]);
  const left = cur ? Math.max(0, (new Date(cur.expiresAt).getTime() - now) / 1000) : 0;
  useEffect(() => { if (cur && left <= 0) { gone.current.add(cur.id); setCur(null); setExpired(true); } }, [cur, left]);
  const done = () => { void qc.invalidateQueries({ queryKey: ["pro-offers"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); void qc.invalidateQueries({ queryKey: ["pro-jobs"] }); };
  const accept = useMutation({
    mutationFn: (id: string) => pro.accept(id),
    onSuccess: (b) => { done(); router.replace(`/pro/accepted/${b.id}`); },
    onError: () => { if (cur) gone.current.add(cur.id); setCur(null); setExpired(true); done(); },
  });
  const decline = useMutation({
    mutationFn: (id: string) => pro.decline(id, reason),
    onSuccess: () => { if (cur) gone.current.add(cur.id); setDeclining(false); setCur(null); done(); router.replace("/pro/home"); },
  });

  if (q.isLoading) return <Loading />;
  if (expired || !cur) {
    return (
      <Screen pad={[20, 20, 28]} gap={18}>
        <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8, paddingBottom: 6 }}>
          <Disc icon="clock" bg="#3A2E00" fg={C.caution} />
          <T d s={30} lh={1.08} center>{expired ? "Request expired" : "No requests right now"}</T>
          <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>{expired ? "Another pro took this job or the time ran out. New requests will keep coming." : "Stay online and new requests near you will pop up here."}</T>
        </View>
        <View style={{ marginTop: "auto", gap: 10 }}>
          <Btn kind="volt" title="See other requests" loading={q.isRefetching} onPress={() => { setExpired(false); void q.refetch(); }} />
          <Btn kind="pline" title="Back to Home" onPress={() => router.replace("/pro/home")} />
        </View>
      </Screen>
    );
  }
  const b = cur.booking;
  const R = 44, L = 2 * Math.PI * R, frac = Math.min(1, left / WINDOW);
  const detail = [b.variant, b.quantity > 1 ? `${b.quantity} units` : null, b.description ? `"${b.description.length > 40 ? `${b.description.slice(0, 40)}…` : b.description}"` : null].filter(Boolean).join(" · ");
  return (
    <Screen gap={20}
      overlay={
        <Sheet visible={declining} onClose={() => setDeclining(false)}>
          <T d s={26} lh={1.1}>Decline this job?</T>
          <T s={14} lh={1.5} c={C.pm}>Declining is fine. A reason helps us send better matches.</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{REASONS.map((r) => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}</View>
          {decline.error && <ErrorNote message={errorMessage(decline.error)} />}
          <Btn kind="red" title="Decline job" loading={decline.isPending} onPress={() => decline.mutate(cur.id)} />
          <Btn kind="pline" title="Go back" onPress={() => setDeclining(false)} />
        </Sheet>
      }>
      <Row><Circle onPress={() => router.back()} /><Lbl>New request</Lbl><View style={{ width: 44 }} /></Row>
      <View style={{ width: 120, height: 120, alignSelf: "center" }}>
        <Svg width={120} height={120} viewBox="0 0 100 100" style={{ transform: [{ rotate: "-90deg" }] }}>
          <SvgCircle cx={50} cy={50} r={R} fill="none" stroke={C.p2} strokeWidth={8} />
          <SvgCircle cx={50} cy={50} r={R} fill="none" stroke={left < 10 ? C.caution : C.volt} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${L}`} strokeDashoffset={L * (1 - frac)} />
        </Svg>
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
          <T d s={32}>{clock(Math.ceil(left))}</T><T s={11} c={C.pm}>to accept</T>
        </View>
      </View>
      <View style={{ alignItems: "center", gap: 4 }}>
        <T d s={30} center>{b.service.name}</T>
        {detail ? <T s={14} c={C.pm} center>{detail}</T> : null}
      </View>
      <Card style={{ paddingVertical: 6, paddingHorizontal: 18 }}>
        <Row style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.p2 }}><T s={14} c={C.pm}>You earn</T><T d s={22} c={C.volt}>{pesoWhole(b.proEarningsCents)}</T></Row>
        <Row style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.p2 }}><T s={14} c={C.pm}>When</T><T s={14} w={700}>{when(b.scheduledAt)}</T></Row>
        <Row style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.p2 }}><T s={14} c={C.pm}>Distance</T><T s={14} w={700}>{[km(b.distanceKm), b.address.city].filter(Boolean).join(" · ")}</T></Row>
        <Row style={{ paddingVertical: 12 }}><T s={14} c={C.pm}>Customer</T><T s={14} w={700}>{shortName(b.customerName) || "Customer"}{b.customerRating ? ` ★ ${b.customerRating.toFixed(1)}` : ""}</T></Row>
      </Card>
      <T s={12} c={C.pm} center>Exact address is shown after you accept.</T>
      {accept.error && <ErrorNote message={errorMessage(accept.error)} />}
      <View style={{ marginTop: "auto", flexDirection: "row", gap: 10 }}>
        <Btn kind="pline" title="Decline" style={{ flex: 1 }} onPress={() => setDeclining(true)} />
        <Btn kind="volt" title="Accept job" style={{ flex: 2 }} loading={accept.isPending} onPress={() => accept.mutate(cur.id)} />
      </View>
    </Screen>
  );
}
