import { useEffect, useState } from "react";
import { Image, Linking, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBooking } from "@/hooks/useBooking";
import { bookings } from "@/services";
import { customerRouteFor } from "@/booking/routes";
import { errorMessage } from "@/lib/api";
import { clock, firstName, pesoWhole, time } from "@/lib/format";
import {
  Btn,
  Card,
  ErrorNote,
  Lbl,
  Loading,
  Row,
  Screen,
  T,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** H3 · Job in progress (BF-InProgress) — live timer, progress and the extra-work approval. */
export default function InProgress() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const b = useBooking(id, 20_000);
  const [now, setNow] = useState(Date.now());
  const [decided, setDecided] = useState<"yes" | "no" | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = b.data?.status;
  useEffect(() => {
    if (s && !["IN_PROGRESS", "EXTRA_WORK_PENDING", "ARRIVED"].includes(s))
      router.replace(customerRouteFor({ id, status: s }));
  }, [s, id]);
  const decide = useMutation({
    mutationFn: async ({
      reqId,
      approve,
    }: {
      reqId: string;
      approve: boolean;
    }) => {
      const r = await bookings.decideExtraWork(id, reqId, approve);
      if (r.checkoutUrl)
        await WebBrowser.openAuthSessionAsync(
          r.checkoutUrl,
          "bluforce://payment",
        );
      return approve;
    },
    onSuccess: (approve) => {
      setDecided(approve ? "yes" : "no");
      void qc.invalidateQueries({ queryKey: ["booking", id] });
    },
  });
  if (!b.data) return <Loading />;
  const x = b.data;
  const ev = (st: string) => x.events.find((e) => e.toStatus === st);
  const started = ev("IN_PROGRESS")?.at;
  const arrived = ev("ARRIVED")?.at;
  const pending = x.extraWork.find((e) => e.status === "pending");
  const before = x.photos?.before.length ?? 0;
  const pro = firstName(x.pro?.fullName) || "Your pro";
  return (
    <Screen>
      <Top fallback="/">
        <T d s={22}>
          Job in progress
        </T>
      </Top>
      <View
        style={{
          padding: 22,
          borderRadius: 28,
          backgroundColor: C.night,
          gap: 10,
          overflow: "hidden",
        }}
      >
        <T s={11} w={800} ls={0.12} c={C.volt}>
          {started
            ? `● WORKING · STARTED ${time(started)}`
            : "● ARRIVED · WAITING FOR START CODE"}
        </T>
        <T d s={48} c={C.white} style={{ fontVariant: ["tabular-nums"] }}>
          {clock(
            started ? (now - new Date(started).getTime()) / 1000 : 0,
          ).padStart(8, "00:")}
        </T>
        <T s={13} c={C.sub}>
          {x.service.name}
          {x.quantity > 1 ? ` · ${x.quantity} units` : ""}
          {x.variant ? ` · ${x.variant}` : ""}
        </T>
      </View>
      <Card style={{ padding: 18, gap: 14 }}>
        <Lbl>Progress</Lbl>
        <Step
          done
          label="Arrived & start code verified"
          at={started ?? arrived}
        />
        <Step
          done={before > 0}
          label={
            before ? `Before photos uploaded (${before})` : "Before photos"
          }
        />
        <Step
          active
          label={pending ? "Waiting for your approval" : "Working on the job"}
        />
        <Step label="After photos & final check" />
      </Card>
      {pending && !decided && (
        <View
          style={{
            padding: 18,
            borderRadius: 24,
            backgroundColor: C.warnBg,
            borderWidth: 1.5,
            borderColor: C.caution,
            gap: 12,
          }}
        >
          <T s={11} w={800} ls={0.12} c={C.warn}>
            ACTION NEEDED · EXTRA WORK
          </T>
          <T s={16} w={700}>
            {pending.description}
          </T>
          {pending.note ? (
            <T s={13} lh={1.5} c="#5C4310">
              {pending.note}
            </T>
          ) : (
            <T s={13} lh={1.5} c="#5C4310">
              {pro} found something that needs extra work.
              {pending.photoUrl ? " Photo attached." : ""}
            </T>
          )}
          {pending.photoUrl && (
            <Image
              source={{ uri: pending.photoUrl }}
              style={{ height: 160, borderRadius: 16 }}
              accessibilityLabel="Photo of the problem"
            />
          )}
          <Row>
            <T s={14}>Parts + labor</T>
            <T d s={22} w={700}>
              +{pesoWhole(pending.amountCents)}
            </T>
          </Row>
          {decide.error && <ErrorNote message={errorMessage(decide.error)} />}
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Btn
              kind="line"
              title="Decline"
              style={{ flex: 1 }}
              disabled={decide.isPending}
              onPress={() =>
                decide.mutate({ reqId: pending.id, approve: false })
              }
            />
            <Btn
              title="Approve"
              style={{ flex: 1 }}
              loading={decide.isPending}
              onPress={() =>
                decide.mutate({ reqId: pending.id, approve: true })
              }
            />
          </View>
        </View>
      )}
      {decided === "yes" && (
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderRadius: 18,
            backgroundColor: C.okBg,
          }}
        >
          <Icon name="check" size={20} color={C.ok} />
          <T s={14} w={700} c={C.ok}>
            Approved. Added to your total.
          </T>
        </View>
      )}
      {decided === "no" && (
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            paddingVertical: 14,
            paddingHorizontal: 16,
            borderRadius: 18,
            backgroundColor: C.chalk,
          }}
        >
          <Icon name="close" size={20} color={C.night} />
          <T s={14} w={700}>
            Declined. {pro} will finish the original job only.
          </T>
        </View>
      )}
      <View style={{ marginTop: "auto", flexDirection: "row", gap: 10 }}>
        <Btn
          kind="line"
          title="Chat"
          icon="chat"
          style={{ flex: 1 }}
          onPress={() => router.push(`/chat/${id}`)}
        />
        <Btn
          title="Safety"
          icon="shield"
          style={{ flex: 1 }}
          onPress={() =>
            router.push({ pathname: "/safety", params: { booking: id } })
          }
        />
      </View>
      <T s={12} mut center onPress={() => void Linking.openURL("tel:911")}>
        Emergency? Call 911
      </T>
    </Screen>
  );
}

function Step({
  done,
  active,
  label,
  at,
}: {
  done?: boolean;
  active?: boolean;
  label: string;
  at?: string | null;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
      <Icon
        name={done ? "check" : active ? "clock" : "camera"}
        size={20}
        color={done ? C.go : active ? C.blue : C.slate}
      />
      <T
        s={14}
        w={active ? 700 : 400}
        c={done || active ? C.night : C.slate}
        flex
      >
        {label}
      </T>
      {at ? (
        <T s={12} mut>
          {time(at).replace(/ [AP]M/, "")}
        </T>
      ) : null}
    </View>
  );
}
