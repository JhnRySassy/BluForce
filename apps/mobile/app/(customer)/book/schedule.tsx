import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBookingFlow } from "@/booking/BookingFlow";
import { useDefaultAddress } from "@/hooks/useHome";
import { account, bookings } from "@/services";
import { errorMessage } from "@/lib/api";
import {
  Btn,
  Card,
  ErrorNote,
  H,
  In,
  Lbl,
  Screen,
  Steps,
  T,
  Tap,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const SLOTS = [8, 9, 11, 13, 15, 17];
const slotLabel = (h: number) =>
  `${h > 12 ? h - 12 : h}:00 ${h >= 12 ? "PM" : "AM"}`;
const days = () =>
  Array.from({ length: 5 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i);
    return d;
  });

/** G2 · Schedule & address (BF-Schedule). With `?reschedule=<bookingId>` it proposes a new time instead (→ I18). */
export default function Schedule() {
  const { reschedule } = useLocalSearchParams<{ reschedule?: string }>();
  const qc = useQueryClient();
  const { draft, update } = useBookingFlow();
  const { data: addresses, address: def } = useDefaultAddress();
  const ds = useMemo(days, []);
  const [mode, setMode] = useState(reschedule ? 1 : draft.asap ? 0 : 1);
  const [day, setDay] = useState(1);
  const [slot, setSlot] = useState<number | null>(null);
  const address = addresses?.find((a) => a.id === draft.addressId) ?? def;
  const [notes, setNotes] = useState(address?.notes ?? "");
  useEffect(() => {
    if (address && !draft.addressId) update((d) => d.setAddress(address.id));
    setNotes(address?.notes ?? "");
  }, [address?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const isPast = (h: number) => {
    const t = new Date(ds[day]!);
    t.setHours(h, 0, 0, 0);
    return t.getTime() < Date.now() + (reschedule ? 60 : 30) * 60_000;
  };
  const iso =
    slot !== null
      ? (() => {
          const t = new Date(ds[day]!);
          t.setHours(slot, 0, 0, 0);
          return t.toISOString();
        })()
      : null;
  const go = useMutation({
    mutationFn: async () => {
      if (reschedule) {
        await bookings.reschedule(reschedule, iso!);
        return "reschedule" as const;
      }
      if (address && notes.trim() !== (address.notes ?? ""))
        await account.updateAddress(address.id, {
          notes: notes.trim() || null,
        });
      return "book" as const;
    },
    onSuccess: (r) => {
      if (r === "reschedule") {
        void qc.invalidateQueries({ queryKey: ["booking", reschedule] });
        router.replace(`/rescheduled/${reschedule}`);
        return;
      }
      void qc.invalidateQueries({ queryKey: ["addresses"] });
      update((d) => (mode === 0 ? d.setAsap(true) : d.setTime(iso)));
      router.push("/book/payment");
    },
  });
  const ready = reschedule
    ? Boolean(iso)
    : Boolean(address) && (mode === 0 || Boolean(iso));
  return (
    <Screen>
      {reschedule ? (
        <Steps step={2} fallback={`/booking/${reschedule}`} />
      ) : (
        <Steps step={2} fallback="/book/details" />
      )}
      <H s={32}>{reschedule ? "Pick a new time" : "When & where?"}</H>
      {!reschedule && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[
            ["ASAP", "Pro arrives in ~45 min"],
            ["Schedule", "Pick a day & time"],
          ].map(([n, s], i) => (
            <Tap
              key={n}
              a11y={n}
              onPress={() => setMode(i)}
              style={{
                flex: 1,
                padding: 16,
                borderRadius: 20,
                borderWidth: 1,
                borderColor: C.starOff,
                backgroundColor: mode === i ? C.night : C.white,
                gap: 4,
              }}
            >
              <T s={16} w={700} c={mode === i ? C.white : C.night}>
                {n}
              </T>
              <T s={12} c={mode === i ? C.sub : C.slate}>
                {s}
              </T>
            </Tap>
          ))}
        </View>
      )}
      {mode === 1 && (
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {ds.map((d, i) => (
              <Tap
                key={i}
                a11y={d.toDateString()}
                onPress={() => {
                  setDay(i);
                  setSlot(null);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: C.starOff,
                  backgroundColor: i === day ? C.blue : C.white,
                  alignItems: "center",
                  gap: 2,
                }}
              >
                <T s={11} w={700} c={i === day ? C.white : C.night}>
                  {i === 0
                    ? "Today"
                    : d.toLocaleDateString("en-US", { weekday: "short" })}
                </T>
                <T d s={22} w={700} c={i === day ? C.white : C.night}>
                  {d.getDate()}
                </T>
              </Tap>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {SLOTS.map((h) => {
              const dis = isPast(h);
              const on = slot === h && !dis;
              return (
                <Tap
                  key={h}
                  a11y={slotLabel(h)}
                  disabled={dis}
                  onPress={() => setSlot(h)}
                  style={{
                    width: "31.8%",
                    minHeight: 48,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: on ? C.night : C.starOff,
                    backgroundColor: dis ? C.muteBg : on ? C.volt : C.white,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <T s={14} w={800} c={dis ? "#A3A9B7" : C.night}>
                    {slotLabel(h)}
                  </T>
                </Tap>
              );
            })}
          </View>
          <T s={12} mut>
            Greyed-out times have passed or are too soon to book.
          </T>
        </>
      )}
      {!reschedule && (
        <View style={{ gap: 10 }}>
          <Lbl>Service address</Lbl>
          <Card style={{ padding: 16, flexDirection: "row", gap: 12 }}>
            <Icon name="pinRing" size={22} color={C.blue} />
            <View style={{ flex: 1, gap: 2 }}>
              <T w={700}>
                {address
                  ? `${address.label} · ${address.line1}`
                  : "No address yet"}
              </T>
              {address ? (
                <T s={13} mut>
                  {address.city}
                </T>
              ) : null}
            </View>
            <T
              s={14}
              w={800}
              c={C.blue}
              onPress={() => router.push("/addresses")}
            >
              {address ? "Edit" : "Add"}
            </T>
          </Card>
          <In
            value={notes}
            onChangeText={setNotes}
            placeholder="Landmark or gate instructions (optional)"
          />
        </View>
      )}
      {go.error && <ErrorNote message={errorMessage(go.error)} />}
      <Btn
        title={reschedule ? "Send new time" : "Continue"}
        style={{ marginTop: "auto" }}
        disabled={!ready}
        loading={go.isPending}
        onPress={() => go.mutate()}
      />
    </Screen>
  );
}
