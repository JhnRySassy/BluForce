import { Image, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/providers/AuthProvider";
import { useBooking } from "@/hooks/useBooking";
import { bookings } from "@/services";
import { ReceiptDocument } from "@/lib/receipt";
import { errorMessage } from "@/lib/api";
import { firstName, pesoWhole, shortDate, time } from "@/lib/format";
import {
  Btn,
  Card,
  ErrorNote,
  H,
  Lbl,
  Loading,
  Row,
  Screen,
  T,
  Tap,
  Top,
} from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** H4 · Done & receipt (BF-Done) */
export default function Done() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const qc = useQueryClient();
  const b = useBooking(id);
  const confirm = useMutation({
    mutationFn: () => bookings.confirm(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["bookings"] });
      router.replace(`/rate/${id}`);
    },
  });
  if (!b.data) return <Loading />;
  const x = b.data;
  const r = new ReceiptDocument(x, profile?.fullName ?? null);
  const waiting = x.status === "AWAITING_CONFIRMATION";
  const disputed = x.status === "DISPUTED";
  const doneAt =
    x.events.find((e) => e.toStatus === "AWAITING_CONFIRMATION")?.at ??
    x.createdAt;
  const guarantee = new Date(
    new Date(doneAt).getTime() + 30 * 86_400_000,
  ).toISOString();
  const before = x.photos?.before[0],
    after = x.photos?.after[0];
  const pro = firstName(x.pro?.fullName) || "Your pro";
  return (
    <Screen>
      <Top fallback="/bookings">
        <T d s={22}>
          {disputed ? "Under review" : "Job complete"}
        </T>
      </Top>
      <View style={{ gap: 6 }}>
        <H s={34} lh={1.02}>
          {waiting
            ? `${pro} says it's done.\nIs everything working?`
            : disputed
              ? "We’re looking\ninto this job."
              : "All done.\nThanks for booking!"}
        </H>
        <T s={14} mut>
          {waiting
            ? "Confirm within 24 hours or it closes automatically."
            : disputed
              ? "Support will update you in your Inbox."
              : `Completed ${shortDate(doneAt)}.`}
        </T>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {[
          ["BEFORE", before, "#C9CFC0", C.night, C.white],
          ["AFTER", after, "#DCE8F7", C.volt, C.night],
        ].map(([l, u, bg, tbg, tfg]) => (
          <View
            key={l}
            style={{
              flex: 1,
              height: 130,
              borderRadius: 20,
              backgroundColor: bg,
              overflow: "hidden",
            }}
          >
            {u ? (
              <Image
                source={{ uri: u }}
                style={{ width: "100%", height: "100%" }}
                accessibilityLabel={`${l} photo`}
              />
            ) : null}
            <View
              style={{
                position: "absolute",
                left: 10,
                top: 10,
                paddingVertical: 4,
                paddingHorizontal: 8,
                borderRadius: 6,
                backgroundColor: tbg,
              }}
            >
              <T s={10} w={800} c={tfg}>
                {l}
              </T>
            </View>
          </View>
        ))}
      </View>
      <Card style={{ overflow: "hidden" }}>
        <View style={{ padding: 18, gap: 10 }}>
          <Row>
            <Lbl>{`Receipt · #${x.code}`}</Lbl>
            <T s={12} mut>
              {shortDate(doneAt)}, {time(doneAt)}
            </T>
          </Row>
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
        </View>
        <Row
          style={{
            paddingVertical: 16,
            paddingHorizontal: 18,
            backgroundColor: C.night,
          }}
        >
          <View>
            <T w={700} c={C.white}>
              Total
            </T>
            <T s={12} c={C.sub}>
              {ReceiptDocument.methodLabel(x.paymentMethod)}
            </T>
          </View>
          <T d s={28} c={C.volt}>
            {pesoWhole(r.total)}
          </T>
        </Row>
      </Card>
      <View
        style={{
          flexDirection: "row",
          gap: 10,
          padding: 14,
          borderRadius: 18,
          backgroundColor: C.okBg,
        }}
      >
        <Icon name="shield" size={20} color="#0E5A2C" />
        <T s={13} lh={1.5} c="#0E5A2C" flex>
          Covered by the 30-day BLUFORCE Guarantee until {shortDate(guarantee)}.
        </T>
      </View>
      {confirm.error && <ErrorNote message={errorMessage(confirm.error)} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        {waiting && (
          <Btn
            title={
              x.paymentMethod === "cash"
                ? `Confirm · I paid ${pesoWhole(r.total)} cash`
                : `Confirm & pay ${pesoWhole(r.total)}`
            }
            loading={confirm.isPending}
            onPress={() => confirm.mutate()}
          />
        )}
        {!waiting && !disputed && !x.rated && (
          <Btn
            title={`Rate ${pro}`}
            onPress={() => router.push(`/rate/${id}`)}
          />
        )}
        {!disputed && (
          <Btn
            kind="line"
            title="Report a problem"
            onPress={() =>
              router.push({
                pathname: "/report/[id]",
                params: { id, type: waiting ? "dispute" : "customer_report" },
              })
            }
          />
        )}
        <Tap
          onPress={() => router.push(`/receipt/${id}`)}
          style={{
            flexDirection: "row",
            gap: 6,
            justifyContent: "center",
            alignItems: "center",
            minHeight: 44,
          }}
        >
          <Icon name="doc" size={16} color={C.blue} />
          <T s={14} w={800} c={C.blue}>
            Download PDF receipt
          </T>
        </Tap>
      </View>
    </Screen>
  );
}
