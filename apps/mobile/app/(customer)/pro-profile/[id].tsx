import { useState } from "react";
import { Alert, Image, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { account, catalog } from "@/services";
import { useBookingFlow } from "@/booking/BookingFlow";
import { useDefaultAddress } from "@/hooks/useHome";
import { ago, firstName, pesoWhole, shortName } from "@/lib/format";
import { Avatar, Btn, Card, Circle, ErrorNote, Footer, Lbl, Loading, Row, Screen, T, Tap, goBack } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** F · Pro profile (BF-ProProfile) */
export default function ProProfile() {
  const { id, preview } = useLocalSearchParams<{ id: string; preview?: string }>();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { at } = useDefaultAddress();
  const { draft, update } = useBookingFlow();
  const [tab, setTab] = useState(0);
  const p = useQuery({ queryKey: ["pro", id], queryFn: () => catalog.pro(id, at) });
  const favs = useQuery({ queryKey: ["favorite-ids"], queryFn: () => account.favoriteIds() });
  const fav = favs.data?.includes(id) ?? false;
  const toggleFav = useMutation({ mutationFn: () => account.setFavorite(id, !fav), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["favorite-ids"] }); void qc.invalidateQueries({ queryKey: ["favorites"] }); } });
  if (p.isLoading) return <Loading />;
  if (p.error || !p.data) return <Screen><ErrorNote message="Couldn’t load this pro." onRetry={() => p.refetch()} /></Screen>;
  const pro = p.data;
  const name = shortName(pro.fullName);
  const dist = pro.distribution ?? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const totalStars = Object.values(dist).reduce((a, b) => a + b, 0) || 1;
  const tags = [pro.ratingAvg >= 4.8 && pro.ratingCount >= 10 ? "TOP RATED" : null, ...pro.certifications.slice(0, 1).map(() => "CERTIFIED"), pro.checks?.governmentId ? "ID VERIFIED" : null].filter(Boolean) as string[];
  const book = () => {
    if (draft.serviceId) { update((d) => d.choosePro(pro.id, pro.fullName)); router.push("/book/details"); return; }
    const first = pro.rates?.[0];
    if (first) { update((d) => d.forService(first.serviceId, first.serviceName).choosePro(pro.id, pro.fullName)); router.push(`/service/${first.serviceId}`); }
  };
  return (
    <Screen pad={[0, 0, 120]} gap={20} edges={["left", "right"]} footer={preview ? undefined :
      <Footer style={{ flexDirection: "row", gap: 10 }}>
        <Btn kind="line" title="" a11y={`Message ${firstName(pro.fullName)}`} icon="chat" style={{ width: 56, paddingHorizontal: 0 }}
          onPress={() => Alert.alert("Chat opens after booking", `You can message ${firstName(pro.fullName)} as soon as they accept your job.`)} />
        <Btn title={`Book ${firstName(pro.fullName)}`} style={{ flex: 1 }} onPress={book} />
      </Footer>
    }>
      <View style={{ height: 260 + insets.top, backgroundColor: C.night, overflow: "hidden", paddingTop: 20 + insets.top, paddingHorizontal: 20 }}>
        <View style={{ position: "absolute", left: -40, right: -40, top: 160 + insets.top, height: 60, transform: [{ rotate: "-14deg" }], backgroundColor: C.blue, opacity: 0.6 }} />
        <Row><Circle onPress={() => goBack("/")} /><Circle icon="heart" iconSize={20} a11y={fav ? "Remove from favorites" : "Save pro"} bg={fav ? C.volt : undefined} onPress={() => toggleFav.mutate()} /></Row>
      </View>
      <View style={{ marginTop: -70, paddingHorizontal: 20, gap: 18 }}>
        <View style={{ borderWidth: 5, borderColor: C.chalk, borderRadius: 39, alignSelf: "flex-start" }}><Avatar name={pro.fullName} uri={pro.avatarUrl} size={110} radius={34} bg={C.infoBg} fs={36} /></View>
        <View style={{ gap: 6 }}>
          <T d s={30}>{name} <T d s={30} c={C.blue}>✓</T></T>
          <T s={14} mut>{[pro.specialty, pro.city, pro.memberSince ? `Member since ${new Date(pro.memberSince).getFullYear()}` : null].filter(Boolean).join(" · ")}</T>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
            {tags.map((t, i) => <View key={t} style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: i === 0 && t === "TOP RATED" ? C.volt : C.white, borderWidth: i === 0 && t === "TOP RATED" ? 0 : 1, borderColor: C.line }}><T s={11} w={800}>{t}</T></View>)}
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[[pro.ratingCount ? pro.ratingAvg.toFixed(1) : "New", "★ rating"], [String(pro.completedJobs), "jobs done"], [pro.onTimeRate != null ? `${pro.onTimeRate}%` : "—", "on time"]].map(([v, l]) => (
            <Card key={l} style={{ flex: 1, padding: 14 }}><T d s={24} w={700}>{v}</T><T s={12} mut>{l}</T></Card>
          ))}
        </View>
        {pro.bio ? <T s={15} lh={1.6} c={C.mute}>{pro.bio}</T> : null}
        {!!pro.rates?.length && (
          <View style={{ gap: 8 }}>
            <Lbl>Services & rates</Lbl>
            {pro.rates.map((r) => <Card key={r.serviceId} style={{ paddingVertical: 14, paddingHorizontal: 16 }}><Row><T s={14} w={700}>{r.serviceName}</T><T s={14} w={800}>{pesoWhole(r.priceCents)}{r.priceUnit === "unit" ? " / unit" : r.priceUnit === "hour" ? " / hr" : ""}</T></Row></Card>)}
          </View>
        )}
        <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 18, borderBottomWidth: 1, borderBottomColor: C.starOff }}>
          {["Reviews", "Work photos", "Credentials"].map((n, i) => (
            <Tap key={n} role="tab" a11y={n} onPress={() => setTab(i)} style={{ paddingVertical: 12, borderBottomWidth: 3, borderBottomColor: tab === i ? C.night : "transparent", marginBottom: -1 }}>
              <T s={14} w={800} c={tab === i ? C.night : C.slate}>{n}</T>
            </Tap>
          ))}
        </View>
        {tab === 0 && <>
          <Card style={{ padding: 16, flexDirection: "row", gap: 16, alignItems: "center" }}>
            <View style={{ alignItems: "center" }}>
              <T d s={40} w={700}>{pro.ratingCount ? pro.ratingAvg.toFixed(1) : "—"}</T>
              <Tap onPress={() => router.push(`/pro-reviews/${pro.id}`)} style={{ minHeight: 44, justifyContent: "center" }}><T s={12} w={800} c={C.blue}>{pro.ratingCount} reviews ›</T></Tap>
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              {([5, 4, 3, 2, 1] as const).map((s) => (
                <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <T s={11} w={700}>{s}</T>
                  <View style={{ flex: 1, height: 6, borderRadius: 999, backgroundColor: C.muteBg }}><View style={{ height: "100%", width: `${Math.round((dist[s] / totalStars) * 100)}%`, borderRadius: 999, backgroundColor: C.night }} /></View>
                </View>
              ))}
            </View>
          </Card>
          {pro.reviews.slice(0, 3).map((r) => (
            <Card key={r.id} style={{ padding: 16, gap: 6 }}>
              <Row><T s={14} w={700}>{r.authorName}</T><T s={12} mut>{ago(r.createdAt)}</T></Row>
              <T s={12} w={700}>{"★".repeat(r.rating)}{r.serviceName ? ` · ${r.serviceName}` : ""}</T>
              {r.comment ? <T s={14} lh={1.5} c={C.mute}>{r.comment}</T> : null}
            </Card>
          ))}
          {pro.reviews.length === 0 && <T s={14} mut>No reviews yet.</T>}
          {pro.ratingCount > 3 && <Btn kind="line" title={`View all ${pro.ratingCount} reviews`} onPress={() => router.push(`/pro-reviews/${pro.id}`)} />}
        </>}
        {tab === 1 && <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(pro.workPhotos?.length ? pro.workPhotos : [null, null, null, null]).map((u, i) => u
              ? <Image key={u} source={{ uri: u }} accessibilityLabel="Work photo" style={{ width: "48.8%", height: 150, borderRadius: 20 }} />
              : <View key={i} style={{ width: "48.8%", height: 150, borderRadius: 20, backgroundColor: ["#DCE3F5", "#E3EBDD", "#EEE6D9", "#DDE7EC"][i] }} />)}
          </View>
          <T s={12} mut>{pro.workPhotos?.length ? "Before/after photos from completed jobs" : "No work photos yet"}</T>
        </>}
        {tab === 2 && (
          <Card style={{ padding: 16, gap: 12 }}>
            {[["Government ID", pro.checks?.governmentId ? "Verified" : "Pending"], ["NBI clearance", pro.checks?.nbiValidUntil ? `Valid · ${new Date(pro.checks.nbiValidUntil).getFullYear()}` : pro.checks?.nbiValidUntil === "" ? "Valid" : "Pending"],
              ...pro.certifications.map((c) => ["Certificate", c.status === "approved" ? "Verified" : "Pending"]), ["Skills assessment", pro.checks?.skillsPassed ? "Passed" : "Pending"]].map(([k, v], i) => (
              <Row key={`${k}${i}`}><T s={14} w={700}>{k}</T><T s={14} w={800} c={v === "Pending" ? C.warn : C.ok}>{v}</T></Row>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
