import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Svg, { G, Path } from "react-native-svg";
import { ThemeScope } from "@/providers/ThemeProvider";
import { useBooking } from "@/hooks/useBooking";
import { bookings, catalog } from "@/services";
import { clock, firstName } from "@/lib/format";
import { useRules } from "@/hooks/useCatalog";
import { errorMessage } from "@/lib/api";
import { Btn, ErrorNote, Lbl, Row, Screen, T } from "@/design/kit";
import { C } from "@/design/tokens";

/** G5 · Matching (BF-Matching) — follows the booking live and moves on to G6 or I16 by itself. */
export default function Matching() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const b = useBooking(id, 8000);
  const near = useQuery({
    queryKey: ["nearby", b.data?.address.lat, b.data?.address.lng],
    queryFn: () =>
      catalog.nearby({ lat: b.data!.address.lat, lng: b.data!.address.lng }),
    enabled: !!b.data,
  });
  const rules = useRules();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = b.data?.status;
  useEffect(() => {
    if (!s) return;
    if (["ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"].includes(s))
      router.replace(`/confirmed/${id}`);
    if (s === "EXPIRED") router.replace(`/no-pro/${id}`);
    if (s === "CANCELLED") router.replace(`/cancelled/${id}`);
  }, [s, id]);
  function confirmCancel() {
    Alert.alert("Cancel this request?", "You won’t be charged and any payment is refunded.", [
      { text: "Keep waiting", style: "cancel" },
      { text: "Cancel request", style: "destructive", onPress: () => void cancel() },
    ]);
  }
  async function retryPay() {
    setBusy(true);
    setErr(null);
    try {
      const r = await bookings.retryPayment(id);
      if (r.checkoutUrl)
        await WebBrowser.openAuthSessionAsync(r.checkoutUrl, "bluforce://payment");
      await qc.invalidateQueries({ queryKey: ["booking", id] });
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function cancel() {
    setBusy(true);
    setErr(null);
    try {
      await bookings.cancel(id, "Cancelled while matching");
      await qc.invalidateQueries({ queryKey: ["bookings"] });
      router.replace("/");
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const elapsed = b.data
    ? (now - new Date(b.data.createdAt).getTime()) / 1000
    : 0;
  const pro = b.data?.pro?.fullName;
  const backups = Math.max(0, (near.data?.count ?? 0) - 1);
  return (
    <ThemeScope mode="pro">
      <Screen bg={C.night} pad={[20, 24, 32]}>
        <Row>
          <Lbl c={C.plbl}>{b.data ? `Booking #${b.data.code}` : "Booking"}</Lbl>
          <T s={14} w={800} c={C.white} onPress={() => router.replace("/")}>
            Minimize
          </T>
        </Row>
        <Rings />
        <View accessibilityRole="text" style={{ gap: 10, marginTop: 20 }}>
          <T d s={30} lh={1.05} c={C.white} center>
            {s === "REQUESTED"
              ? "Waiting for\nyour payment…"
              : pro
                ? `Sending to\n${firstName(pro)}…`
                : "Finding your\npro…"}
          </T>
          <T s={15} c={C.sub} center>
            {s === "REQUESTED"
              ? "Your booking starts once the payment goes through. Closed the payment page? You can reopen it."
              : `Each pro has ${rules.data?.acceptWindowSeconds ?? 60} seconds to reply. If they can't make it, we'll offer the next best pro.`}
          </T>
        </View>
        <View
          style={{ flexDirection: "row", gap: 8, justifyContent: "center" }}
        >
          <View
            style={{
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: C.pTrack,
            }}
          >
            <T s={12} w={800} c={C.volt}>
              {clock(elapsed)} elapsed
            </T>
          </View>
          <View
            style={{
              paddingVertical: 8,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: C.pTrack,
            }}
          >
            <T s={12} w={800} c={C.white}>
              {backups} backup{backups === 1 ? "" : "s"} nearby
            </T>
          </View>
        </View>
        {(err || b.error) && (
          <ErrorNote message={err ?? errorMessage(b.error)} />
        )}
        <View style={{ marginTop: "auto", gap: 10 }}>
          {s === "REQUESTED" && (
            <Btn kind="volt" title="Pay now" loading={busy} onPress={retryPay} />
          )}
          <Btn
            kind="pline"
            title="Cancel request"
            loading={busy && s !== "REQUESTED"}
            disabled={busy}
            onPress={confirmCancel}
          />
        </View>
      </Screen>
    </ThemeScope>
  );
}

/** Three Volt rings expanding from the logo (ring 2.4s ease-out, 0.8s apart). */
function Rings() {
  const vals = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 800),
          Animated.timing(v, {
            toValue: 1,
            duration: 2400,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(v, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View
      style={{
        width: 260,
        height: 260,
        alignSelf: "center",
        marginTop: 40,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {vals.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: "absolute",
            width: 260,
            height: 260,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: C.volt,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
            transform: [
              {
                scale: v.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.4, 1.6],
                }),
              },
            ],
          }}
        />
      ))}
      <View
        style={{
          width: 120,
          height: 120,
          borderRadius: 999,
          backgroundColor: C.blue,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Svg width={64} height={64} viewBox="0 0 44 44">
          <G transform="translate(22 22) scale(.9) translate(-22 -20.5)">
            <Path
              d="M6 9H21V32Z"
              fill="#F6F0E2"
              stroke="#F6F0E2"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <Path
              d="M38 9H23V32Z"
              fill="#F6F0E2"
              stroke="#F6F0E2"
              strokeWidth={2}
              strokeLinejoin="round"
            />
            <Path
              d="M10 14L19 28M34 14L25 28"
              fill="none"
              stroke="#1A2E94"
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray="3 3"
            />
          </G>
        </Svg>
      </View>
    </View>
  );
}
