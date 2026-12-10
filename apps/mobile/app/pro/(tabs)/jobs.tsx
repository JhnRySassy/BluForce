import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { BookingDTO } from "@bluforce/shared";
import { useAuth } from "@/providers/AuthProvider";
import { pro } from "@/services";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { pesoWhole, shortDate, shortName, time } from "@/lib/format";
import { Card, Chip, Empty, Lbl, Screen, Skeleton, T } from "@/design/kit";
import { C } from "@/design/tokens";

const ACTIVE = new Set(["EN_ROUTE", "ARRIVED", "IN_PROGRESS", "EXTRA_WORK_PENDING", "AWAITING_CONFIRMATION"]);
type Tab = "upcoming" | "active" | "past";

/** Pro · Jobs (BF-T-Jobs) */
export default function Jobs() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>("upcoming");
  const up = useQuery({ queryKey: ["pro-jobs", "upcoming"], queryFn: () => pro.jobs("upcoming") });
  const act = useQuery({ queryKey: ["pro-jobs", "active"], queryFn: () => pro.jobs("active") });
  const past = useQuery({ queryKey: ["pro-jobs", "past"], queryFn: () => pro.jobs("past") });
  useRealtimeInvalidate("bookings", profile ? `pro_id=eq.${profile.id}` : undefined, [["pro-jobs"]], !!profile);
  const active = (act.data?.items ?? []).filter((b) => ACTIVE.has(b.status));
  const upcoming = [...(up.data?.items ?? []), ...(act.data?.items ?? []).filter((b) => !ACTIVE.has(b.status))];
  const done = past.data?.items ?? [];
  const loading = up.isLoading || act.isLoading;
  const head = (b: BookingDTO) => (b.scheduledAt ? `${shortDate(b.scheduledAt)} · ${time(b.scheduledAt)}`.toUpperCase() : "ASAP");
  const card = (b: BookingDTO, kind: "active" | "upcoming" | "done") => (
    <Card key={b.id} onPress={() => router.push(kind === "done" ? `/pro/earning/${b.id}` : kind === "upcoming" ? `/pro/upcoming/${b.id}` : `/pro/job/${b.id}`)}
      style={{ padding: 16, gap: 6, ...(kind === "active" ? { borderWidth: 1.5, borderColor: C.volt } : {}) }}>
      <T s={11} w={800} ls={0.1} c={kind === "active" ? C.volt : C.pm}>
        {kind === "active" ? `● ${b.status === "EN_ROUTE" ? "ON THE WAY" : b.status === "ARRIVED" ? "ARRIVED" : b.status === "AWAITING_CONFIRMATION" ? "WAITING FOR CUSTOMER" : "IN PROGRESS"}` : kind === "done" ? (b.scheduledAt ?? b.createdAt ? shortDate(b.scheduledAt ?? b.createdAt).toUpperCase() : "") : head(b)}
      </T>
      <T d s={20} lh={1.15} w={700}>{b.service.name}{b.quantity > 1 ? ` × ${b.quantity}` : ""}</T>
      <T s={13} lh={1.5} c={C.pm}>{shortName(b.customer.fullName)} · {b.address.city || b.address.line1} · {kind === "done" ? (b.status === "CANCELLED" ? "Cancelled" : `${b.status === "PAID" ? "Paid" : "Done"} · +${pesoWhole(b.price.proEarningsCents)}`) : `You earn ${pesoWhole(b.price.proEarningsCents)}`}</T>
    </Card>
  );
  const show = (t: Tab) => tab === t;
  return (
    <Screen nav gap={18} refreshing={up.isRefetching} onRefresh={() => { void up.refetch(); void act.refetch(); void past.refetch(); }}>
      <T d s={30}>Jobs</T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Chip label={`Upcoming${upcoming.length ? ` ${upcoming.length}` : ""}`} on={show("upcoming")} onPress={() => setTab("upcoming")} />
        <Chip label={`Active${active.length ? ` ${active.length}` : ""}`} on={show("active")} onPress={() => setTab("active")} />
        <Chip label="Done" on={show("past")} onPress={() => setTab("past")} />
      </View>
      {loading && <Skeleton h={100} />}
      {(show("upcoming") || show("active")) && active.length > 0 && <><Lbl>Active now</Lbl>{active.map((b) => card(b, "active"))}</>}
      {show("upcoming") && upcoming.length > 0 && <><Lbl>Upcoming</Lbl>{upcoming.map((b) => card(b, "upcoming"))}</>}
      {(show("upcoming") || show("past")) && done.length > 0 && <><Lbl>Done</Lbl>{(show("past") ? done : done.slice(0, 3)).map((b) => card(b, "done"))}</>}
      {!loading && ((show("active") && !active.length) || (show("upcoming") && !upcoming.length && !active.length && !done.length) || (show("past") && !done.length)) &&
        <Empty title={show("past") ? "No finished jobs yet" : "No jobs yet"} body="Go online from Home to start getting requests." />}
    </Screen>
  );
}
