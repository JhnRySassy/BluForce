import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBooking } from "@/hooks/useBooking";
import { bookings } from "@/services";
import { errorMessage } from "@/lib/api";
import { pesoWhole, shortName, whenShort } from "@/lib/format";
import {
  Btn,
  Card,
  ErrorNote,
  Lbl,
  Radio,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const REASONS = [
  "I need a different time",
  "I booked by mistake",
  "My plans changed",
  "The pro asked me to cancel",
  "Something else",
];

/** I9 · Cancel booking (BF-Cancel) */
export default function Cancel() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const b = useBooking(id);
  const preview = useQuery({
    queryKey: ["cancel-preview", id],
    queryFn: () => bookings.cancelPreview(id),
  });
  const [r, setR] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fee = preview.data?.feeCents ?? 0;
  async function cancel() {
    setBusy(true);
    setErr(null);
    try {
      await bookings.cancel(id, REASONS[r]!);
      await qc.invalidateQueries({ queryKey: ["bookings"] });
      router.replace({
        pathname: "/cancelled/[id]",
        params: { id, fee: String(fee) },
      });
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const x = b.data;
  return (
    <Screen pad={[20, 20, 20]} gap={18}>
      <Top
        title="Cancel booking"
        titleSize={26}
        sub={x ? `#${x.code}` : undefined}
        fallback={`/booking/${id}`}
      />
      {x && (
        <Card
          style={{
            padding: 16,
            flexDirection: "row",
            gap: 12,
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: C.infoBg,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="tool" size={22} color={C.blue} />
          </View>
          <View style={{ flex: 1 }}>
            <T w={700}>
              {x.service.name}
              {x.quantity > 1 ? ` × ${x.quantity}` : ""}
            </T>
            <T s={13} mut>
              {whenShort(x.scheduledAt)}
              {x.pro ? ` · ${shortName(x.pro.fullName)}` : ""}
            </T>
          </View>
        </Card>
      )}
      {fee > 0 && (
        <View
          style={{
            flexDirection: "row",
            gap: 12,
            alignItems: "flex-start",
            padding: 16,
            borderRadius: 22,
            backgroundColor: C.warnBg,
          }}
        >
          <Icon name="alert" size={22} color="#5C3A00" />
          <T s={14} lh={1.5} c="#5C3A00" flex>
            <T s={14} w={700} c="#5C3A00">
              A {pesoWhole(fee)} fee may apply.
            </T>{" "}
            Your pro already accepted this booking.{" "}
            {x?.status === "ACCEPTED" && (
              <T
                s={14}
                w={800}
                c="#5C3A00"
                style={{ textDecorationLine: "underline" }}
                onPress={() =>
                  router.replace({
                    pathname: "/book/schedule",
                    params: { reschedule: id },
                  })
                }
              >
                Reschedule instead
              </T>
            )}
            {x?.status === "ACCEPTED" ? " to avoid it." : ""}
          </T>
        </View>
      )}
      <Lbl>Why are you cancelling?</Lbl>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
        {REASONS.map((t, i) => {
          const on = r === i;
          return (
            <Tap
              key={t}
              role="radio"
              a11y={t}
              onPress={() => setR(i)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 58,
                paddingHorizontal: 16,
                borderRadius: 18,
                borderWidth: 1.5,
                borderColor: on ? C.night : C.line,
                backgroundColor: on ? C.night : C.white,
              }}
            >
              <Radio
                on={on}
                ring={on ? C.volt : C.line2}
                dot={on ? C.volt : "transparent"}
              />
              <T s={15} w={700} c={on ? C.white : C.night}>
                {t}
              </T>
            </Tap>
          );
        })}
      </View>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        {r >= 0 ? (
          <Btn
            kind="red"
            title={
              fee > 0
                ? `Cancel booking · ${pesoWhole(fee)} fee`
                : "Cancel booking"
            }
            loading={busy}
            onPress={cancel}
          />
        ) : (
          <View
            style={{
              minHeight: 56,
              borderRadius: 999,
              backgroundColor: C.line2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T s={16} w={800} c={C.slate}>
              Pick a reason to continue
            </T>
          </View>
        )}
        <Btn
          kind="line"
          title="Keep my booking"
          onPress={() => router.back()}
        />
      </View>
    </Screen>
  );
}
