import { useState } from "react";
import { Linking, Platform, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { BookingDTO } from "@bluforce/shared";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { pesoWhole } from "@/lib/format";
import { Avatar, Btn, Card, Chip, Circle, ErrorNote, In, Loading, Row, Screen, Sheet, T, Tap } from "@/design/kit";
import { MapArt } from "@/design/MapArt";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const STEPS = ["Accepted", "On the way", "Arrived", "Working"];
const stepOf = (s: BookingDTO["status"]) => (s === "ACCEPTED" || s === "RESCHEDULE_REQUESTED" ? 0 : s === "EN_ROUTE" ? 1 : s === "ARRIVED" ? 2 : 3);

/** P4 · Active job (BF-T-Job): Start driving → I've arrived → Enter start code → Finish job. */
export default function Job() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useProJob(id);
  useRealtimeInvalidate("bookings", `id=eq.${id}`, [["pro-job", id]], !!id);
  const [codeOpen, setCodeOpen] = useState(false); const [code, setCode] = useState("");
  const refresh = (b: BookingDTO) => { qc.setQueryData(["pro-job", id], b); void qc.invalidateQueries({ queryKey: ["pro-jobs"] }); void qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); };
  const act = useMutation({
    mutationFn: async (k: "drive" | "arrive" | "start") => (k === "drive" ? pro.enRoute(id) : k === "arrive" ? pro.arrive(id) : pro.start(id, code)),
    onSuccess: (b, k) => { refresh(b); if (k === "arrive") router.push(`/pro/arrived/${id}`); if (k === "start") { setCodeOpen(false); setCode(""); } },
  });
  const withdraw = useMutation({
    mutationFn: () => pro.withdrawExtraWork(id),
    onSuccess: refresh,
  });
  const b = q.data;
  if (q.isLoading || !b) return <Loading />;
  if (b.status === "CANCELLED" || b.status === "EXPIRED") {
    return (
      <Screen><Row><Circle onPress={() => router.back()} /><View /></Row><T d s={28}>This job was cancelled</T><T s={15} c={C.pm}>The booking was cancelled or expired. You won’t be charged and your standing isn’t affected.</T><Btn kind="volt" title="Back to Home" onPress={() => router.replace("/pro/home")} /></Screen>
    );
  }
  const st = stepOf(b.status);
  const waiting = b.status === "AWAITING_CONFIRMATION";
  const finished = b.status === "COMPLETED" || b.status === "PAID" || b.status === "DISPUTED";
  const pendingExtra = b.extraWork.find((e) => e.status === "pending");
  const status = waiting ? "WAITING FOR CUSTOMER" : finished ? "DONE" : b.status === "EXTRA_WORK_PENDING" ? "WAITING FOR APPROVAL" : STEPS[st]!.toUpperCase();
  const nav = () => {
    const { lat, lng } = b.address;
    const url = Platform.select({ ios: `maps://?daddr=${lat},${lng}`, default: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` })!;
    void Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`));
  };
  const notes = [b.description ? `"${b.description}"` : null, b.photos?.job.length ? `${b.photos.job.length} photo${b.photos.job.length === 1 ? "" : "s"}` : null, b.address.label && b.address.label !== "Home" ? b.address.label : null].filter(Boolean).join(" · ");
  return (
    <Screen nav refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      overlay={
        <Sheet visible={codeOpen} onClose={() => setCodeOpen(false)}>
          <T d s={26} lh={1.1}>Enter start code</T>
          <T s={14} lh={1.5} c={C.pm}>Ask the customer for the 4-digit code in their app. The job timer starts once it matches.</T>
          <In value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" placeholder="0000" autoFocus maxLength={4} style={{ fontSize: 28, letterSpacing: 12, textAlign: "center" }} />
          {act.error && act.variables === "start" && <ErrorNote message={errorMessage(act.error)} />}
          <Btn kind="volt" title="Start job" disabled={code.length !== 4} loading={act.isPending} onPress={() => act.mutate("start")} />
        </Sheet>
      }>
      <Row>
        <Circle onPress={() => router.back()} />
        <T s={11} w={800} ls={0.12} c={C.volt}>● {status}</T>
        <Circle icon="flag" a11y="Report a problem" onPress={() => router.push(`/pro/report/${id}`)} />
      </Row>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {STEPS.map((n, i) => { const on = i <= st || waiting || finished; return (
          <View key={n} style={{ flex: 1, gap: 6 }}><View style={{ height: 6, borderRadius: 999, backgroundColor: on ? C.volt : C.p2 }} /><T s={10} w={700} c={on ? C.white : C.plbl}>{n}</T></View>
        ); })}
      </View>
      <View style={{ height: 200, borderRadius: 24, overflow: "hidden", backgroundColor: C.pNav }}>
        <MapArt variant="job" height={200} width={350} />
        <Tap onPress={nav} a11y="Navigate" style={{ position: "absolute", right: 12, bottom: 12, flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.white }}>
          <Icon name="nav" size={16} color={C.night} /><T s={13} w={800} c={C.night}>Navigate{b.tracking ? ` · ${b.tracking.etaMinutes} min` : ""}</T>
        </Tap>
      </View>
      <Card style={{ padding: 16, gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Avatar name={b.customer.fullName} uri={b.customer.avatarUrl} size={48} radius={16} bg={C.blue} fg={C.white} fs={16} />
          <View style={{ flex: 1 }}><T w={700}>{b.customer.fullName}</T><T s={12} c={C.pm}>{b.address.line1}{b.address.city ? `, ${b.address.city}` : ""}</T></View>
          <Circle icon="chat" a11y="Chat" onPress={() => router.push(`/pro/chat/${id}`)} />
          <Circle icon="phone" a11y="Call" onPress={() => router.push(`/pro/call/${id}`)} />
        </View>
        {notes ? <View style={{ padding: 12, borderRadius: 14, backgroundColor: C.pNav }}><T s={13} lh={1.5} c={C.pm}>{notes}</T></View> : null}
      </Card>
      {pendingExtra && <Card style={{ padding: 16, gap: 6, borderColor: C.caution }}><T s={11} w={800} ls={0.1} c={C.caution}>WAITING FOR APPROVAL</T><T w={700}>{pendingExtra.description} · {pesoWhole(pendingExtra.amountCents)}</T><T s={13} c={C.pm}>Don’t start the extra work until the customer approves it. If they don’t answer in 2 hours it is declined automatically.</T><Btn kind="pline" title="Withdraw request" loading={withdraw.isPending} onPress={() => withdraw.mutate()} /></Card>}
      {withdraw.error && <ErrorNote message={errorMessage(withdraw.error)} />}
      {act.error && act.variables !== "start" && <ErrorNote message={errorMessage(act.error)} />}
      {finished ? <Btn kind="volt" title={b.rated ? "View earnings" : "Rate the customer"} onPress={() => router.push(b.rated ? `/pro/earning/${id}` : `/pro/rate-customer/${id}`)} />
        : waiting ? <Btn kind="volt" title="Waiting for customer confirmation" disabled />
        : st === 0 ? <Btn kind="volt" title="Start driving" loading={act.isPending} onPress={() => act.mutate("drive")} />
        : st === 1 ? <Btn kind="volt" title="I've arrived" loading={act.isPending} onPress={() => act.mutate("arrive")} />
        : st === 2 ? <Btn kind="volt" title="Enter start code" onPress={() => setCodeOpen(true)} />
        : <Btn kind="volt" title="Finish job" disabled={!!pendingExtra} onPress={() => router.push(`/pro/complete/${id}`)} />}
      {!finished && !waiting && (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {st === 2 && <Chip label="Before photos" style={{ flex: 1, justifyContent: "center" }} onPress={() => router.push(`/pro/arrived/${id}`)} />}
          {b.status === "IN_PROGRESS" && <Chip label="Extra work" style={{ flex: 1, justifyContent: "center" }} onPress={() => router.push(`/pro/extra/${id}`)} />}
          {st <= 1 && <Chip label="Cancel job" style={{ flex: 1, justifyContent: "center" }} onPress={() => router.push(`/pro/cancel-job/${id}`)} />}
          {st >= 2 && <Chip label="Report a problem" style={{ flex: 1, justifyContent: "center" }} onPress={() => router.push(`/pro/report/${id}`)} />}
        </View>
      )}
    </Screen>
  );
}
