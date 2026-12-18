import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useBooking } from "@/hooks/useBooking";
import { useRules } from "@/hooks/useCatalog";
import { bookings } from "@/services";
import { errorMessage } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { customerRouteFor } from "@/booking/routes";
import { ReceiptDocument } from "@/lib/receipt";
import { firstName, pesoWhole, shortName, time, whenShort } from "@/lib/format";
import {
  Avatar,
  Btn,
  Card,
  Lbl,
  Loading,
  Row,
  Screen,
  T,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** I8 · Booking details (BF-BookingDetail). `?open=1` (from a notification) forwards live bookings to their live screen. */
export default function BookingDetail() {
  const { id, open } = useLocalSearchParams<{ id: string; open?: string }>();
  const b = useBooking(id);
  const rules = useRules();
  useEffect(() => {
    if (
      open === "1" &&
      b.data &&
      !["ACCEPTED", "RESCHEDULE_REQUESTED"].includes(b.data.status)
    )
      router.replace(customerRouteFor(b.data));
  }, [open, b.data]);
  const qc = useQueryClient();
  const [withdrawing, setWithdrawing] = useState(false);
  async function withdraw() {
    setWithdrawing(true);
    try {
      await bookings.withdrawReschedule(id);
      await qc.invalidateQueries({ queryKey: ["booking", id] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setWithdrawing(false);
    }
  }
  if (!b.data) return <Loading />;
  const x = b.data;
  const pro = x.pro;
  const r = new ReceiptDocument(x, null);
  const ev = (s: string) => x.events.find((e) => e.toStatus === s)?.at;
  const fee = rules.data ? pesoWhole(rules.data.lateCancelFeeCents) : "a";
  const upcoming = [
    "ACCEPTED",
    "RESCHEDULE_REQUESTED",
    "MATCHING",
    "REQUESTED",
  ].includes(x.status);
  const label =
    {
      ACCEPTED: "CONFIRMED",
      RESCHEDULE_REQUESTED: "NEW TIME SENT",
      MATCHING: "FINDING A PRO",
      REQUESTED: "AWAITING PAYMENT",
    }[x.status as string] ?? x.status.replace(/_/g, " ");
  const steps: [string, string | undefined, string][] = [
    [
      "Requested",
      ev("REQUESTED") ?? x.createdAt,
      whenShort(x.createdAt).replace(" · ", ", "),
    ],
    [
      "Accepted",
      ev("ACCEPTED"),
      pro ? shortName(pro.fullName) : "Waiting for a pro",
    ],
    [
      "On the way",
      ev("EN_ROUTE"),
      x.scheduledAt ? whenShort(x.scheduledAt).split(" · ")[0]! : "ASAP",
    ],
    ["Done", ev("AWAITING_CONFIRMATION"), "Pay after the job"],
  ];
  return (
    <Screen pad={[20, 20, 112]} gap={18}>
      <Top fallback="/bookings">
        <View style={{ flex: 1 }}>
          <T d s={24}>
            Booking details
          </T>
          <T s={12} mut>
            #{x.code}
          </T>
        </View>
      </Top>
      <View
        style={{
          borderRadius: 28,
          backgroundColor: C.night,
          padding: 22,
          gap: 6,
        }}
      >
        <View
          style={{
            alignSelf: "flex-start",
            paddingVertical: 6,
            paddingHorizontal: 12,
            borderRadius: 99,
            backgroundColor: C.volt,
          }}
        >
          <T s={11} w={800} ls={0.1}>
            {label}
          </T>
        </View>
        <T d s={30} lh={1.1} c={C.white}>
          {x.scheduledAt ? whenShort(x.scheduledAt) : "As soon as possible"}
        </T>
        <T s={14} c={C.sub}>
          {pro
            ? `${firstName(pro.fullName)} will arrive within your 1-hour window.`
            : "We’re matching you with a verified pro."}
        </T>
      </View>
      {pro && (
        <Card style={{ padding: 16, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{ borderWidth: 2, borderColor: C.blue, borderRadius: 99 }}
            >
              <Avatar
                name={pro.fullName}
                uri={pro.avatarUrl}
                size={48}
                radius={99}
                bg={C.infoBg}
                fg={C.blue}
                fs={18}
              />
            </View>
            <View style={{ flex: 1 }}>
              <T w={700}>{shortName(pro.fullName)} ✓</T>
              <T s={13} mut>
                Verified pro · {x.proSpecialty ?? x.service.name}
              </T>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn
              kind="line"
              small
              title="Chat"
              icon="inbox"
              style={{ flex: 1, minHeight: 48 }}
              onPress={() => router.push(`/chat/${id}`)}
            />
            <Btn
              kind="line"
              small
              title="Call"
              icon="phone"
              style={{ flex: 1, minHeight: 48 }}
              onPress={() => router.push(`/call/${id}`)}
            />
          </View>
        </Card>
      )}
      <Lbl>Progress</Lbl>
      <Card style={{ paddingVertical: 8, paddingHorizontal: 16 }}>
        {steps.map(([n, at, sub]) => (
          <View
            key={n}
            style={{
              flexDirection: "row",
              gap: 12,
              alignItems: "center",
              minHeight: 40,
            }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 99,
                backgroundColor: at ? C.ok : C.white,
                borderWidth: 2,
                borderColor: at ? C.ok : C.line2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {at && <Icon name="check" size={14} color={C.white} width={3} />}
            </View>
            <T s={14} w={700} c={at ? C.night : C.slate} flex>
              {n}
            </T>
            <T s={12} c={C.slate}>
              {at && n !== "Requested" && n !== "Accepted" ? time(at) : sub}
            </T>
          </View>
        ))}
      </Card>
      <Lbl>Job</Lbl>
      <Card style={{ padding: 16, gap: 12 }}>
        <Row>
          <T s={14} w={800}>
            Service
          </T>
          <T s={14} w={800}>
            {x.service.name}
            {x.quantity > 1 ? ` × ${x.quantity}` : ""}
          </T>
        </Row>
        {x.variant ? (
          <Row>
            <T s={14}>Unit</T>
            <T s={14}>{x.variant}</T>
          </Row>
        ) : null}
        <View
          style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}
        >
          <Icon name="pin" size={20} color={C.night} />
          <View style={{ flex: 1 }}>
            <T s={14}>
              {x.address.line1}, {x.address.city}
            </T>
            <T s={12} mut>
              Gate code shared with your pro
            </T>
          </View>
        </View>
        <T s={13} lh={1.5} mut>
          {x.description}
        </T>
      </Card>
      <Lbl>Payment</Lbl>
      <Card style={{ padding: 16, gap: 10 }}>
        {r.lines.map((l, i) => (
          <Row key={i}>
            <T s={14} c={l.promo ? C.ok : undefined}>
              {l.label}
            </T>
            <T s={14} c={l.promo ? C.ok : undefined}>
              {l.cents < 0 ? "−" : ""}
              {pesoWhole(Math.abs(l.cents))}
            </T>
          </Row>
        ))}
        <View style={{ height: 1, backgroundColor: C.muteBg }} />
        <Row>
          <T s={14} w={800}>
            Estimated total
          </T>
          <T s={14} w={800}>
            {pesoWhole(r.total)}
          </T>
        </Row>
        <Row>
          <T s={14}>Pay with</T>
          <T s={14}>{ReceiptDocument.methodLabel(x.paymentMethod)}</T>
        </Row>
      </Card>
      {upcoming && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Btn
            title={x.status === "RESCHEDULE_REQUESTED" ? "Withdraw new time" : "Reschedule"}
            icon="calendar"
            style={{ flex: 1 }}
            loading={withdrawing}
            disabled={x.status !== "ACCEPTED" && x.status !== "RESCHEDULE_REQUESTED"}
            onPress={() =>
              x.status === "RESCHEDULE_REQUESTED"
                ? void withdraw()
                : router.push({
                    pathname: "/book/schedule",
                    params: { reschedule: id },
                  })
            }
          />
          <Btn
            kind="line"
            title="Cancel booking"
            textColor={C.red}
            style={{ flex: 1 }}
            onPress={() => router.push(`/cancel/${id}`)}
          />
        </View>
      )}
      {!upcoming && (
        <Btn
          title="Open live view"
          onPress={() => router.replace(customerRouteFor(x))}
        />
      )}
      <T s={12} lh={1.5} c={C.slate} center>
        Free until a pro accepts and for 5 minutes after. Later, a {fee} fee may apply to online payments.{" "}
        <T s={12} w={800} c={C.blue} onPress={() => router.push("/help")}>
          Need help?
        </T>
      </T>
    </Screen>
  );
}
