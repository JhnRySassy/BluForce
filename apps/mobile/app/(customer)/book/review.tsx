import { useRef, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useBookingFlow } from "@/booking/BookingFlow";
import { useDefaultAddress } from "@/hooks/useHome";
import { useRules } from "@/hooks/useCatalog";
import { account, bookings, catalog, photos } from "@/services";
import { errorMessage } from "@/lib/api";
import { pesoWhole, shortName, when } from "@/lib/format";
import {
  Btn,
  Card,
  Check,
  ErrorNote,
  H,
  Lbl,
  Row,
  Screen,
  Skeleton,
  Steps,
  T,
  Tap,
} from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C, GROUPS, type GroupKey } from "@/design/tokens";

/** G4 · Review & confirm (BF-Review) */
export default function Review() {
  const qc = useQueryClient();
  const { draft, reset } = useBookingFlow();
  const { data: addresses } = useDefaultAddress();
  const rules = useRules();
  const [agree, setAgree] = useState(true);
  // Credits: on by default for online payments, off for cash. The customer can switch it either way.
  const credits = useQuery({ queryKey: ["credits"], queryFn: () => account.credits() });
  const availableCredits = credits.data?.totalCents ?? 0;
  const [creditsChoice, setCreditsChoice] = useState<boolean | null>(null);
  const useCredits = availableCredits > 0 && (creditsChoice ?? draft.method !== "cash");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // One key per "Confirm booking" attempt: if the network drops and the customer taps again,
  // the server returns the booking it already made instead of charging twice.
  const attemptKey = useRef(`bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
  const svc = useQuery({
    queryKey: ["service", draft.serviceId],
    queryFn: () => catalog.service(draft.serviceId!),
    enabled: !!draft.serviceId,
  });
  const pro = useQuery({
    queryKey: ["pro", draft.proId],
    queryFn: () => catalog.pro(draft.proId!),
    enabled: !!draft.proId,
  });
  const quote = useQuery({
    queryKey: [
      "quote",
      draft.serviceId,
      draft.proId,
      draft.quantity,
      draft.promoCode,
      useCredits,
    ],
    queryFn: () =>
      bookings.quote({
        serviceId: draft.serviceId!,
        proId: draft.proId ?? undefined,
        quantity: draft.quantity,
        promoCode: draft.promoCode ?? undefined,
        useCredits,
      }),
    enabled: !!draft.serviceId,
  });
  const address = addresses?.find((a) => a.id === draft.addressId);
  const g =
    GROUPS[(svc.data?.group ?? "carpentry") as GroupKey] ?? GROUPS.carpentry;
  const q = quote.data;
  const fee = rules.data ? pesoWhole(rules.data.lateCancelFeeCents) : "a fee";
  const windowH = rules.data ? Math.round(rules.data.lateCancelWindowMinutes / 60) : 2;

  async function confirm() {
    if (!draft.serviceId || !draft.addressId) return;
    setBusy(true);
    setErr(null);
    try {
      const photoPaths: string[] = [];
      for (const p of draft.photos)
        photoPaths.push(
          await photos.upload("job-photos", p, (n) =>
            bookings.photoUploadUrl(n),
          ),
        );
      const res = await bookings.create({
        serviceId: draft.serviceId,
        proId: draft.proId ?? undefined,
        quantity: draft.quantity,
        promoCode: draft.promoCode ?? undefined,
        useCredits,
        addressId: draft.addressId,
        description: draft.description,
        photoPaths,
        scheduledAt: draft.asap ? undefined : (draft.scheduledAt ?? undefined),
        paymentMethod: draft.method,
        variant: draft.variant ?? undefined,
        idempotencyKey: attemptKey.current,
      });
      if (res.checkoutUrl)
        await WebBrowser.openAuthSessionAsync(
          res.checkoutUrl,
          "bluforce://payment",
        );
      await qc.invalidateQueries({ queryKey: ["bookings"] });
      void qc.invalidateQueries({ queryKey: ["credits"] });
      reset();
      router.replace(`/matching/${res.booking.id}`);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const rows: [string, string][] = [
    [
      "Pro",
      draft.proId
        ? `${shortName(draft.proName)}${pro.data?.ratingCount ? ` ★ ${pro.data.ratingAvg.toFixed(1)}` : ""}`
        : "Auto-match · fastest top-rated",
    ],
    ["When", draft.asap ? "As soon as possible" : when(draft.scheduledAt)],
    ["Where", address ? address.line1 : "—"],
    [
      "Issue",
      `${draft.issues[0] ?? "Details added"}${draft.photos.length ? ` · ${draft.photos.length} photo${draft.photos.length === 1 ? "" : "s"}` : ""}`,
    ],
    ["Payment", draft.methodLabel || draft.method],
  ];
  return (
    <Screen>
      <Steps step={4} fallback="/book/payment" />
      <H s={32}>Looks good?</H>
      <Card style={{ overflow: "hidden" }}>
        <View
          style={{
            padding: 18,
            backgroundColor: C.night,
            flexDirection: "row",
            gap: 12,
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              backgroundColor: C.blue,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name={g.icon as IconName} size={22} color={C.white} />
          </View>
          <View>
            <T s={17} w={700} c={C.white}>
              {draft.serviceName}
            </T>
            <T s={13} c={C.sub}>
              {[
                draft.variant,
                draft.quantity > 1 ? `${draft.quantity} units` : null,
              ]
                .filter(Boolean)
                .join(" · ") || g.name}
            </T>
          </View>
        </View>
        <View style={{ paddingVertical: 6, paddingHorizontal: 18 }}>
          {rows.map(([k, v], i) => (
            <Row
              key={k}
              style={{
                paddingVertical: 12,
                borderBottomWidth: i < rows.length - 1 ? 1 : 0,
                borderBottomColor: C.muteBg,
              }}
            >
              <T s={14} mut>
                {k}
              </T>
              <T
                s={14}
                w={700}
                style={{ flexShrink: 1, textAlign: "right" }}
                lines={1}
              >
                {v}
              </T>
            </Row>
          ))}
        </View>
      </Card>
      <Card style={{ padding: 18, gap: 10 }}>
        <Lbl>Price breakdown</Lbl>
        {!q && <Skeleton h={90} r={12} />}
        {q && (
          <>
            <Row>
              <T s={14}>
                {draft.serviceName}
                {draft.quantity > 1 ? ` × ${draft.quantity}` : ""}
              </T>
              <T s={14}>{pesoWhole(q.jobPriceCents)}</T>
            </Row>
            <Row>
              <T s={14}>Service fee</T>
              <T s={14}>{pesoWhole(q.serviceFeeCents)}</T>
            </Row>
            {q.discountCents > 0 && (
              <Row>
                <T s={14} c={C.ok}>
                  Promo {draft.promoCode}
                </T>
                <T s={14} c={C.ok}>
                  −{pesoWhole(q.discountCents)}
                </T>
              </Row>
            )}
            {q.creditsAppliedCents > 0 && (
              <Row>
                <T s={14} c={C.ok}>
                  Credits
                </T>
                <T s={14} c={C.ok}>
                  −{pesoWhole(q.creditsAppliedCents)}
                </T>
              </Row>
            )}
            <Row
              style={{
                paddingTop: 10,
                borderTopWidth: 1,
                borderStyle: "dashed",
                borderTopColor: C.line2,
              }}
            >
              <T w={700}>Estimated total</T>
              <T d s={24} w={700}>
                {pesoWhole(q.totalCents)}
              </T>
            </Row>
          </>
        )}
        {quote.error && (
          <ErrorNote
            message={errorMessage(quote.error)}
            onRetry={() => quote.refetch()}
          />
        )}
        <T s={12} lh={1.5} mut>
          Extra parts are quoted on site and need your approval in the app.
        </T>
      </Card>
      {availableCredits > 0 && (
        <Tap
          role="checkbox"
          a11y="Use my credits"
          onPress={() => setCreditsChoice(!useCredits)}
          style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}
        >
          <Check on={useCredits} />
          <T s={13} lh={1.5} w={500} c={C.mute} flex>
            Use my credits ({pesoWhole(availableCredits)} available). They lower the total
            you pay{draft.method === "cash" ? " in cash" : ""}.
          </T>
        </Tap>
      )}
      <Tap
        role="checkbox"
        a11y="I agree to the cancellation policy"
        onPress={() => setAgree(!agree)}
        style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}
      >
        <Check on={agree} />
        <T s={13} lh={1.5} w={500} c={C.mute} flex>
          I agree to the cancellation policy: free until a pro accepts and for 5
          minutes after. Then, if the job starts within {windowH} hour
          {windowH === 1 ? "" : "s"}, a {fee} fee may be taken from your online payment.
        </T>
      </Tap>
      {err && <ErrorNote message={err} />}
      <Btn
        kind="dark"
        textColor={agree && q ? C.volt : undefined}
        title={
          agree && q
            ? `Confirm booking · ${pesoWhole(q.totalCents)}`
            : "Confirm booking"
        }
        style={{ marginTop: "auto" }}
        disabled={!agree || !q || !address}
        loading={busy}
        onPress={confirm}
      />
    </Screen>
  );
}
