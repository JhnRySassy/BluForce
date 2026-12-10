import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { BookingDTO } from "@bluforce/shared";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { bookings } from "@/services";
import { customerRouteFor } from "@/booking/routes";
import { pesoWhole, shortDate, shortName, whenRelative } from "@/lib/format";
import {
  Btn,
  Card,
  Empty,
  ErrorNote,
  Row,
  Screen,
  Skeleton,
  T,
  Tap,
} from "@/design/kit";
import { C } from "@/design/tokens";

/** Status chip colors from I1 (ON THE WAY blue, CONFIRMED green, COMPLETED grey, CANCELLED red). */
export function statusChip(s: BookingDTO["status"]): {
  label: string;
  c: string;
  bg: string;
} {
  switch (s) {
    case "EN_ROUTE":
      return { label: "ON THE WAY", c: C.blue, bg: C.infoBg };
    case "ARRIVED":
      return { label: "ARRIVED", c: C.blue, bg: C.infoBg };
    case "IN_PROGRESS":
    case "EXTRA_WORK_PENDING":
      return { label: "IN PROGRESS", c: C.blue, bg: C.infoBg };
    case "ACCEPTED":
      return { label: "CONFIRMED", c: C.ok, bg: C.okBg };
    case "RESCHEDULE_REQUESTED":
      return { label: "NEW TIME SENT", c: C.warn, bg: C.warnBg };
    case "REQUESTED":
    case "MATCHING":
      return { label: "FINDING A PRO", c: C.warn, bg: C.warnBg };
    case "AWAITING_CONFIRMATION":
      return { label: "CONFIRM JOB", c: C.warn, bg: C.warnBg };
    case "COMPLETED":
    case "PAID":
      return { label: "COMPLETED", c: C.mute, bg: C.muteBg };
    case "DISPUTED":
      return { label: "UNDER REVIEW", c: C.warn, bg: C.warnBg };
    case "EXPIRED":
      return { label: "NO PRO FOUND", c: C.bad, bg: C.badBg };
    default:
      return { label: "CANCELLED", c: C.bad, bg: C.badBg };
  }
}

/** I1 · Bookings (BF-Bookings) */
export default function Bookings() {
  const { profile } = useAuth();
  const [tab, setTab] = useState(0);
  const active = useQuery({
    queryKey: ["bookings", "active"],
    queryFn: () => bookings.list("active"),
  });
  const past = useQuery({
    queryKey: ["bookings", "past"],
    queryFn: () => bookings.list("past"),
  });
  useRealtimeInvalidate(
    "bookings",
    profile ? `customer_id=eq.${profile.id}` : undefined,
    [["bookings"]],
    !!profile,
  );
  const q = tab === 0 ? active : past;
  const last = past.data?.items.find(
    (b) => b.status === "COMPLETED" || b.status === "PAID",
  );
  return (
    <Screen nav refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <T d s={34}>
        Bookings
      </T>
      <View
        style={{
          flexDirection: "row",
          padding: 5,
          borderRadius: 999,
          backgroundColor: C.line,
        }}
      >
        {[
          `Upcoming${active.data ? ` · ${active.data.total}` : ""}`,
          "Past",
        ].map((n, i) => (
          <Tap
            key={n}
            role="tab"
            a11y={n}
            onPress={() => setTab(i)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 999,
              backgroundColor: tab === i ? C.night : "transparent",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T s={14} w={800} c={tab === i ? C.white : C.slate}>
              {n}
            </T>
          </Tap>
        ))}
      </View>
      {q.isLoading && [0, 1].map((i) => <Skeleton key={i} h={110} />)}
      {q.error && (
        <ErrorNote
          message="Couldn’t load your bookings."
          onRetry={() => q.refetch()}
        />
      )}
      {q.data?.items.length === 0 && (
        <Empty
          title={tab === 0 ? "No bookings yet" : "No past bookings"}
          body="When you book a pro, you'll track them and see receipts here."
          action={
            <Btn
              title="Find a pro"
              onPress={() => router.push("/search")}
              style={{ alignSelf: "stretch" }}
            />
          }
        />
      )}
      {q.data?.items.map((b) => {
        const chip = statusChip(b.status);
        const sub =
          tab === 0
            ? whenRelative(b.scheduledAt ?? b.createdAt)
            : `${shortDate(b.scheduledAt ?? b.createdAt)} · ${pesoWhole(b.price.totalCents)}`;
        return (
          <Card
            key={b.id}
            onPress={() => router.push(customerRouteFor(b))}
            style={{ padding: 18, gap: 12, overflow: "hidden" }}
          >
            <Row>
              <View
                style={{
                  paddingVertical: 5,
                  paddingHorizontal: 10,
                  borderRadius: 999,
                  backgroundColor: chip.bg,
                }}
              >
                <T s={11} w={800} ls={0.06} c={chip.c}>
                  {chip.label}
                </T>
              </View>
              <T s={12} mut>
                #{b.code}
              </T>
            </Row>
            <View style={{ gap: 3 }}>
              <T s={17} w={700}>
                {b.service.name}
              </T>
              <T s={13} mut>
                {b.pro
                  ? shortName(b.pro.fullName)
                  : b.status === "EXPIRED"
                    ? "No pro found"
                    : "Finding a pro"}{" "}
                · {sub}
              </T>
            </View>
          </Card>
        );
      })}
      {tab === 1 && last && (
        <Btn
          kind="line"
          title={`Book again: ${last.service.name}`}
          onPress={() => router.push(`/service/${last.service.id}`)}
        />
      )}
    </Screen>
  );
}
