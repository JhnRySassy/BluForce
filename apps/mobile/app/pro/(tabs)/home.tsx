import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { currentPosition } from "@/hooks/useLocation";
import { useDashboard } from "@/hooks/usePro";
import { clock, km, pesoWhole, shortName, time } from "@/lib/format";
import { Card, Circle, ErrorNote, Lbl, Row, Screen, Skeleton, T, Tap } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };

/** P2 · Pro home (BF-T-Home) */
export default function ProHome() {
  const { profile, switchMode } = useAuth();
  const qc = useQueryClient();
  const q = useDashboard();
  const d = q.data;
  const [online, setOnline] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const on = online ?? d?.isOnline ?? false;
  useEffect(() => { if (d) setOnline(null); }, [d?.isOnline]); // eslint-disable-line react-hooks/exhaustive-deps
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const suspended = d?.verificationStatus === "suspended";
  const vs = d?.verificationStatus ?? profile?.proStatus ?? "draft";
  const unverified = !!vs && vs !== "approved" && vs !== "suspended";
  const lockCopy = vs === "submitted" || vs === "in_review"
    ? { title: "Verification in review", sub: "We’re checking your documents. Usually 1–2 business days.", cta: "View status", href: "/pro/pending" }
    : vs === "action_needed"
    ? { title: "Fix your application", sub: "We need a few things updated before you can go online.", cta: "See what to fix", href: "/pro/rejected" }
    : { title: "Get verified to start earning", sub: "Add your ID, NBI clearance and skills. Then you can go online and get job requests.", cta: "Start verification", href: "/pro/verify" };
  async function toggle() {
    if (unverified) { router.push(lockCopy.href as never); return; }
    if (suspended) return;
    const next = !on; setOnline(next); setBusy(true);
    try { await pro.setStatus(next, next ? await currentPosition().catch(() => null) : null); await qc.invalidateQueries({ queryKey: ["pro-dashboard"] }); }
    catch (e) { setOnline(!next); Alert.alert(errorMessage(e)); } finally { setBusy(false); }
  }
  const left = d?.offer ? Math.max(0, Math.round((new Date(d.offer.expiresAt).getTime() - now) / 1000)) : 0;
  const [first, ...rest] = d?.schedule ?? [];
  return (
    <Screen nav refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Row>
        <View><Lbl>{greet()}</Lbl><T d s={26}>{shortName(profile?.fullName) || "Pro"}</T></View>
        <Circle icon="bell" a11y="Notifications" onPress={() => router.push("/pro/notifications")} />
      </Row>
      {profile?.isCustomer ? (
      <Tap onPress={() => void switchMode("customer").catch((e) => Alert.alert(errorMessage(e)))} style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: C.pNav, borderWidth: 1, borderColor: C.p3 }}>
          <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: C.volt }} />
          <T s={13} w={800}>PRO MODE</T><T s={13} w={700} c={C.pFaint}>· Switch to Customer</T>
        </Tap>
      ) : (
        <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, backgroundColor: C.pNav, borderWidth: 1, borderColor: C.p3 }}>
          <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: C.volt }} /><T s={13} w={800}>PRO MODE</T>
        </View>
      )}
      {suspended && <ErrorNote message={`Your account is paused${d?.suspendedUntil ? ` until ${time(d.suspendedUntil)}` : ""}. ${d?.suspensionReason ?? "Contact support to learn more."}`} />}
      {unverified && (
        <Card style={{ padding: 18, gap: 12, borderColor: C.volt, borderWidth: 1 }}>
          <Row><T s={11} w={800} ls={0.1} c={C.volt}>● NOT VERIFIED YET</T></Row>
          <T d s={20}>{lockCopy.title}</T>
          <T s={14} c={C.pm}>{lockCopy.sub}</T>
          <Tap onPress={() => router.push(lockCopy.href as never)} style={{ minHeight: 48, borderRadius: 999, backgroundColor: C.volt, alignItems: "center", justifyContent: "center" }}><T s={15} w={800} c={C.night}>{lockCopy.cta}</T></Tap>
        </Card>
      )}
      <Tap role="switch" a11y={unverified ? "Offline. Get verified to go online" : on ? "You're online" : "You're offline"} onPress={toggle} disabled={busy || suspended}
        style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 18, borderRadius: 26, backgroundColor: on ? C.go : C.p1, opacity: unverified ? 0.55 : 1 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T s={18} w={700}>{on ? "You're online" : "You're offline"}</T>
          <T s={13} c="rgba(255,255,255,.85)">{unverified ? "Locked until you’re verified" : on ? `Receiving jobs within ${d?.travelRadiusKm ?? 5} km` : d?.vacationMode ? "Vacation mode is on" : "Go online to get job requests"}</T>
        </View>
        <View style={{ width: 66, height: 36, borderRadius: 999, backgroundColor: on ? C.volt : C.p3 }}><View style={{ position: "absolute", top: 4, left: on ? 34 : 4, width: 28, height: 28, borderRadius: 999, backgroundColor: C.night }} /></View>
      </Tap>
      {on && d?.offer && left > 0 && (
        <Tap onPress={() => router.push("/pro/request")} style={{ padding: 18, borderRadius: 24, backgroundColor: C.volt, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.night, alignItems: "center", justifyContent: "center" }}><Icon name="bolt" size={22} color={C.volt} /></View>
          <View style={{ flex: 1 }}><T w={700} c={C.night}>New job request</T><T s={13} c={C.night}>{d.offer.serviceName}{d.offer.distanceKm != null ? ` · ${km(d.offer.distanceKm)}` : ""} · {clock(left)} left</T></View>
          <Icon name="next" size={20} color={C.night} />
        </Tap>
      )}
      {q.isLoading ? <Skeleton h={110} /> : (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Card style={{ flex: 1, padding: 16, gap: 4 }}><Lbl>Today</Lbl><T d s={26}>{pesoWhole(d?.todayEarningsCents ?? 0)}</T><T s={12} w={700} c={C.pGreen}>{d?.todayJobs ?? 0} job{d?.todayJobs === 1 ? "" : "s"} done</T></Card>
          <Card style={{ flex: 1, padding: 16, gap: 4 }}><Lbl>Rating</Lbl><T d s={26}>{d?.ratingCount ? `${d.ratingAvg.toFixed(1)} ★` : "New"}</T><T s={12} c={C.pm}>Acceptance {d?.acceptanceRate != null ? `${Math.round(d.acceptanceRate * 100)}%` : "—"}</T></Card>
        </View>
      )}
      <Row><T d s={20}>Today's schedule</T><T s={14} w={800} c={C.volt} onPress={() => router.push("/pro/jobs")}>All jobs</T></Row>
      {!q.isLoading && !first && <Card style={{ padding: 16 }}><T s={14} c={C.pm}>No jobs scheduled today. {on ? "New requests will pop up here." : "Go online to get requests."}</T></Card>}
      {first && (
        <Card onPress={() => router.push(`/pro/job/${first.id}`)} style={{ padding: 16, gap: 10 }}>
          <Row><T s={11} w={800} ls={0.1} c={C.volt}>{first.status === "IN_PROGRESS" ? "● IN PROGRESS" : `NEXT · ${first.at ? time(first.at).toUpperCase() : "ASAP"}`}</T><T s={12} c={C.pm}>{km(first.distanceKm)}</T></Row>
          <T s={16} w={700}>{first.serviceName}{first.quantity > 1 ? ` · ${first.quantity} units` : ""}</T>
          <T s={13} c={C.pm}>{shortName(first.customerName)} · {first.place}</T>
        </Card>
      )}
      {rest.map((s) => (
        <Card key={s.id} onPress={() => router.push(`/pro/job/${s.id}`)} style={{ padding: 16, gap: 6 }}>
          <Row><T s={11} w={800} ls={0.1} c={C.pm}>{s.at ? time(s.at).toUpperCase() : "ASAP"}</T><T s={12} c={C.pm}>{km(s.distanceKm)}</T></Row>
          <T s={16} w={700}>{s.serviceName}</T>
          <T s={13} c={C.pm}>{shortName(s.customerName)} · {s.place}</T>
        </Card>
      ))}
      {d?.hotZone && (
        <Card style={{ padding: 16, flexDirection: "row", gap: 12, alignItems: "center" }}>
          <Icon name="trend" size={24} color={C.volt} />
          <View style={{ flex: 1 }}><T w={700}>Hot zone: {d.hotZone.area}</T><T s={12} c={C.pm}>High demand {d.hotZone.window} today</T></View>
        </Card>
      )}
    </Screen>
  );
}
