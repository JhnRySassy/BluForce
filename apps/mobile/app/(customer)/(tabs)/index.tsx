import { View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { BookingDTO, CategoryDTO, ServiceDTO } from "@bluforce/shared";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtimeInvalidate } from "@/hooks/useRealtime";
import { useDefaultAddress } from "@/hooks/useHome";
import { account, bookings, catalog } from "@/services";
import { openBooking } from "@/booking/routes";
import { firstName, pesoWhole, shortName, time } from "@/lib/format";
import {
  Avatar,
  Card,
  Circle,
  ErrorNote,
  Lbl,
  Row,
  Screen,
  Skeleton,
  T,
  Tap,
} from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C, GROUPS, GROUP_ORDER, type GroupKey } from "@/design/tokens";

/** Live card copy + progress for each status (B1 "● LIVE · ON THE WAY"). */
export const LIVE: Partial<
  Record<BookingDTO["status"], { label: string; pct: number }>
> = {
  REQUESTED: { label: "WAITING FOR PAYMENT", pct: 8 },
  MATCHING: { label: "FINDING A PRO", pct: 18 },
  ACCEPTED: { label: "CONFIRMED", pct: 32 },
  RESCHEDULE_REQUESTED: { label: "NEW TIME REQUESTED", pct: 32 },
  EN_ROUTE: { label: "ON THE WAY", pct: 64 },
  ARRIVED: { label: "ARRIVED", pct: 76 },
  IN_PROGRESS: { label: "WORKING", pct: 86 },
  EXTRA_WORK_PENDING: { label: "ACTION NEEDED", pct: 86 },
  AWAITING_CONFIRMATION: { label: "CONFIRM JOB", pct: 96 },
  DISPUTED: { label: "UNDER REVIEW", pct: 96 },
};

/** B1 · Home (BF-Home) */
export default function Home() {
  const { profile } = useAuth();
  const { address, at } = useDefaultAddress();
  const cats = useQuery({
    queryKey: ["categories"],
    queryFn: () => catalog.categories(),
    staleTime: 300_000,
  });
  const active = useQuery({
    queryKey: ["bookings", "active"],
    queryFn: () => bookings.list("active", 5),
  });
  const pros = useQuery({
    queryKey: ["top-pros", at?.lat, at?.lng],
    queryFn: () => catalog.topPros(at),
  });
  const promos = useQuery({
    queryKey: ["promos"],
    queryFn: () => account.promos(),
  });
  const notifs = useQuery({
    queryKey: ["notifications"],
    queryFn: () => account.notifications(20),
  });
  const referral = useQuery({
    queryKey: ["referral"],
    queryFn: () => account.referral(),
  });
  useRealtimeInvalidate(
    "bookings",
    profile ? `customer_id=eq.${profile.id}` : undefined,
    [["bookings"]],
    !!profile,
  );
  const live = active.data?.items[0];
  const unread = notifs.data?.items.filter((n) => !n.readAt).length ?? 0;
  const services = (cats.data ?? []).flatMap((c: CategoryDTO) => c.services);
  const promo = promos.data?.promos.find(
    (p) => p.serviceId && services.some((s) => s.id === p.serviceId),
  );
  const featured: ServiceDTO | undefined = promo
    ? services.find((s) => s.id === promo.serviceId)
    : (services
        .filter((s) => s.group === "aircon" && s.basePriceCents)
        .sort((a, b) => (a.basePriceCents ?? 0) - (b.basePriceCents ?? 0))[0] ??
      services.find((s) => s.basePriceCents));
  const refresh = () => {
    void cats.refetch();
    void active.refetch();
    void pros.refetch();
    void notifs.refetch();
  };

  return (
    <Screen nav refreshing={active.isRefetching} onRefresh={refresh}>
      <Row>
        <Tap
          a11y="Change service address"
          onPress={() => router.push("/location")}
          style={{ flexShrink: 1 }}
        >
          <Lbl>Service address</Lbl>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <T s={15} w={700} lines={1} style={{ flexShrink: 1 }}>
              {address
                ? address.line1.split(",").slice(0, 1).join("") +
                  (address.city ? `, ${address.city}` : "")
                : "Add an address"}
            </T>
            <View style={{ transform: [{ rotate: "90deg" }] }}>
              <Icon name="next" size={16} color={C.night} />
            </View>
          </View>
        </Tap>
        <View>
          <Circle
            icon="bell"
            iconSize={20}
            a11y={unread ? `Notifications, ${unread} new` : "Notifications"}
            onPress={() => router.push("/notifications")}
          />
          {unread > 0 && (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 9,
                right: 10,
                width: 9,
                height: 9,
                borderRadius: 999,
                backgroundColor: C.stop,
                borderWidth: 2,
                borderColor: C.white,
              }}
            />
          )}
        </View>
      </Row>

      <T d s={40} lh={1}>
        {`Hi ${firstName(profile?.fullName) || "there"},\nwhat needs `}
        <T d s={40} lh={1} style={{ backgroundColor: C.volt }}>
          {" "}
          fixing?{" "}
        </T>
      </T>

      {/* Search pill: two sibling taps (not nested) so web renders valid <button>s. Same look as the design's .search. */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          minHeight: 60,
          paddingLeft: 18,
          paddingRight: 8,
          borderRadius: 999,
          backgroundColor: C.white,
          borderWidth: 1,
          borderColor: C.line,
          shadowColor: C.night,
          shadowOpacity: 0.4,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 10 },
          elevation: 3,
        }}
      >
        <Tap
          a11y="Search for a service"
          onPress={() => router.push("/search")}
          style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "stretch" }}
        >
          <Icon name="search" size={22} color={C.slate} />
          <T s={15} w={600} c={C.slate} flex>
            "Aircon not cooling…"
          </T>
        </Tap>
        <Tap
          a11y="Search by voice"
          onPress={() =>
            router.push({ pathname: "/search", params: { voice: "1" } })
          }
          style={{
            width: 44,
            height: 44,
            borderRadius: 999,
            backgroundColor: C.night,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="mic" size={20} color={C.volt} />
        </Tap>
      </View>

      {live && <LiveCard b={live} />}

      <Row>
        <T d s={22}>
          Services
        </T>
        <T s={14} w={800} c={C.blue} onPress={() => router.push("/categories")}>
          See all
        </T>
      </Row>
      <Bento />

      {featured && (
        <Tap
          onPress={() => router.push(`/service/${featured.id}`)}
          style={{
            minHeight: 170,
            padding: 22,
            borderRadius: 28,
            backgroundColor: C.blue,
            justifyContent: "space-between",
            overflow: "hidden",
            gap: 10,
          }}
        >
          <T s={11} w={800} ls={0.12} c={C.infoBg2}>
            {(promo?.description || "POPULAR NOW").toUpperCase()}
          </T>
          <T d s={28} lh={1.05} c={C.white} style={{ maxWidth: 230 }}>
            {featured.name}
            {featured.basePriceCents
              ? ` from ${pesoWhole(featured.basePriceCents)}`
              : ""}
          </T>
          <View
            style={{
              alignSelf: "flex-start",
              paddingVertical: 10,
              paddingHorizontal: 16,
              borderRadius: 999,
              backgroundColor: C.volt,
            }}
          >
            <T s={14} w={800}>
              Book now
            </T>
          </View>
        </Tap>
      )}

      <Row>
        <T d s={22}>
          Top pros near you
        </T>
        <T
          s={14}
          w={800}
          c={C.blue}
          onPress={() => featured && router.push(`/pros/${featured.id}`)}
        >
          See all
        </T>
      </Row>
      {pros.isLoading && <Skeleton h={84} />}
      {pros.error && (
        <ErrorNote
          message="Couldn’t load pros near you."
          onRetry={() => pros.refetch()}
        />
      )}
      {pros.data?.slice(0, 3).map((p) => (
        <Card
          key={p.id}
          onPress={() => router.push(`/pro-profile/${p.id}`)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            padding: 14,
          }}
        >
          <Avatar name={p.fullName} uri={p.avatarUrl} size={56} radius={18} />
          <View style={{ flex: 1, gap: 3 }}>
            <T s={15} w={700}>
              {shortName(p.fullName)}{" "}
              <T s={15} w={700} c={C.blue}>
                ✓
              </T>
            </T>
            <T s={13} mut>
              {p.specialty}
            </T>
            <T s={12} w={700}>
              ★ {p.ratingAvg.toFixed(1)} · {p.completedJobs} jobs
            </T>
          </View>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 999,
              backgroundColor: C.chalk,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="next" size={18} color={C.night} />
          </View>
        </Card>
      ))}
      {pros.data?.length === 0 && (
        <T s={14} mut>
          Verified pros near you will show up here.
        </T>
      )}

      <View
        style={{
          flexDirection: "row",
          gap: 12,
          padding: 18,
          borderRadius: 24,
          backgroundColor: C.okBg,
        }}
      >
        <Icon name="shield" size={28} color={C.ok} />
        <View style={{ flex: 1, gap: 4 }}>
          <T w={700}>BLUFORCE Guarantee</T>
          <T s={13} lh={1.5} c={C.mute}>
            Not fixed right? We send a pro back within 30 days at no cost.
          </T>
        </View>
      </View>

      <Tap
        onPress={() => router.push("/refer")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 18,
          borderRadius: 24,
          backgroundColor: C.white,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: C.blue,
        }}
      >
        <Icon name="gift" size={28} color={C.blue} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w={700}>
            Give {pesoWhole(referral.data?.rewardCents ?? 20000)}, get{" "}
            {pesoWhole(referral.data?.friendRewardCents ?? 20000)}
          </T>
          <T s={13} mut>
            Invite friends with code {referral.data?.code ?? "…"}
          </T>
        </View>
        <Icon name="next" size={18} color={C.night} />
      </Tap>
    </Screen>
  );
}

function LiveCard({ b }: { b: BookingDTO }) {
  const s = LIVE[b.status] ?? { label: b.status.replace(/_/g, " "), pct: 50 };
  const right = b.scheduledAt
    ? b.status === "EN_ROUTE"
      ? `ETA ${time(b.scheduledAt)}`
      : time(b.scheduledAt)
    : "ASAP";
  return (
    <Tap
      a11y={`Open booking ${b.code}`}
      onPress={() => openBooking(b)}
      style={{
        padding: 20,
        borderRadius: 26,
        backgroundColor: C.night,
        gap: 12,
        overflow: "hidden",
      }}
    >
      <Row>
        <T s={11} w={800} ls={0.12} c={C.volt}>
          ● LIVE · {s.label}
        </T>
        <T s={13} c={C.sub}>
          {right}
        </T>
      </Row>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar
          name={b.pro?.fullName ?? b.service.name}
          uri={b.pro?.avatarUrl}
          size={48}
          radius={16}
          bg={C.blue}
          fg={C.white}
          fs={16}
        />
        <View style={{ flex: 1 }}>
          <T s={16} w={700} c={C.white}>
            {b.service.name}
            {b.quantity > 1 ? ` · ${b.quantity} units` : ""}
          </T>
          <T s={13} c={C.sub}>
            {b.pro ? shortName(b.pro.fullName) : "Finding your pro"} · {b.code}
          </T>
        </View>
        <Icon name="next" size={22} color={C.white} />
      </View>
      <View
        style={{
          height: 6,
          borderRadius: 999,
          backgroundColor: C.pTrack,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${s.pct}%`,
            height: "100%",
            backgroundColor: C.volt,
          }}
        />
      </View>
    </Tap>
  );
}

/** The 4-column bento from the design: Aircon 2×2, Electrical and Plumbing 2×1, then four 1×1 tiles and "All services". */
function Bento() {
  const tile = (g: GroupKey, size: "xl" | "md" | "sm", style: object) => {
    const x = GROUPS[g];
    const big = size === "xl" ? 150 : size === "md" ? 86 : 58;
    const fs = size === "xl" ? 26 : size === "md" ? 18 : 12;
    return (
      <Tap
        key={g}
        a11y={x.name}
        onPress={() =>
          router.push({ pathname: "/categories", params: { group: g } })
        }
        style={[
          {
            overflow: "hidden",
            justifyContent: "space-between",
            alignItems: "flex-start",
            padding: 12,
            borderRadius: 24,
            backgroundColor: x.bg,
          },
          style,
        ]}
      >
        <View
          style={{
            position: "absolute",
            right: -12,
            bottom: -12,
            opacity: 0.22,
          }}
        >
          <Icon name={x.icon as IconName} size={big} color={x.c} width={1.2} />
        </View>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 13,
            backgroundColor: "rgba(255,255,255,.75)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={x.icon as IconName} size={22} color={x.c} />
        </View>
        <T d s={fs} lh={1.1}>
          {x.name}
        </T>
      </Tap>
    );
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 10, height: 194 }}>
        {tile("aircon", "xl", { flex: 1 })}
        <View style={{ flex: 1, gap: 10 }}>
          {tile("electrical", "md", { flex: 1 })}
          {tile("plumbing", "md", { flex: 1 })}
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 10, height: 92 }}>
        {(["appliance", "auto", "cleaning", "carpentry"] as GroupKey[]).map(
          (g) => tile(g, "sm", { flex: 1 }),
        )}
      </View>
      <Tap
        a11y="All services"
        onPress={() => router.push("/categories")}
        style={{
          height: 56,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 20,
          borderRadius: 999,
          backgroundColor: C.night,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="grid" size={22} color={C.volt} />
          <T s={15} w={800} c={C.volt}>
            All services
          </T>
        </View>
        <Icon name="arrow" size={22} color={C.volt} />
      </Tap>
    </View>
  );
}
export const groupOrder = GROUP_ORDER;
