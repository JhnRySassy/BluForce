import { Alert, View } from "react-native";
import { router, type Href } from "expo-router";
import { useAuth } from "@/providers/AuthProvider";
import { errorMessage } from "@/lib/api";
import { account } from "@/services";
import { useProSettings } from "@/hooks/usePro";
import { pesoWhole, shortName } from "@/lib/format";
import { Avatar, Lbl, Row, Screen, T, Tap } from "@/design/kit";
import { Icon, type IconName } from "@/design/Icon";
import { C } from "@/design/tokens";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WD = [1, 2, 3, 4, 5, 6, 0];
const hm = (t: string) => { const [h, m] = t.split(":").map(Number); const ap = h! >= 12 ? "PM" : "AM"; return `${((h! + 11) % 12) + 1}:${String(m ?? 0).padStart(2, "0")} ${ap}`; };
const UNIT: Record<string, string> = { unit: " / unit", hour: " / hr", job: "" };
const box = { borderRadius: 24, backgroundColor: C.pNav, borderWidth: 1, borderColor: C.p3, paddingVertical: 8, paddingHorizontal: 16 } as const;

/** P7 · Pro Me (BF-T-Me) */
export default function ProMe() {
  const { profile, switchMode, setProfile } = useAuth();
  const addCustomer = () => Alert.alert("Create a customer profile?", "You’ll be able to book services with this same account. You’ll stay in Pro mode for now.", [{ text: "Cancel", style: "cancel" }, { text: "Create", onPress: () => void account.enableRole("customer").then(setProfile).catch((e) => Alert.alert(errorMessage(e))) }]);
  const q = useProSettings(); const s = q.data;
  const days = new Set((s?.availability ?? []).map((a) => a.weekday));
  const first = s?.availability[0];
  const verif: [string, string][] = s ? [["Government ID", s.verification.governmentId], ["NBI clearance", s.verification.nbi], [`Skills: ${s.skills.slice(0, 2).join(" & ").toLowerCase() || "your trade"}`, s.verification.skills]] : [];
  const section = (title: string, href: Href) => <Row><Lbl c={C.pFaint}>{title}</Lbl><Tap onPress={() => router.push(href)} style={{ minHeight: 44, justifyContent: "center" }}><T s={13} w={800} c={C.volt}>Edit</T></Tap></Row>;
  const links: [IconName, string, Href, boolean?][] = [
    ["user", "Public profile", "/pro/profile"], ["pin", "Service area", "/pro/area"], ["star", "My reviews", "/pro/reviews"], ["book", "Pro standards", "/pro/standards"],
    ["shieldPlain", "Safety", "/pro/safety"], ["doc", "Documents", "/pro/documents"], ["bell", "Notifications", "/pro/notif-settings"], ["help", "Help center", "/pro/help"], ["logoutAlt", "Log out", "/pro/logout", true],
  ];
  return (
    <Screen nav gap={18} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View style={{ borderWidth: 3, borderColor: C.volt, borderRadius: 99 }}><Avatar name={profile?.fullName} uri={s?.avatarUrl ?? profile?.avatarUrl} size={58} radius={99} bg={C.infoBg} fg={C.blue} fs={22} /></View>
        <View style={{ flex: 1, gap: 4 }}>
          <T d s={26}>{shortName(profile?.fullName)}</T>
          <View style={{ alignSelf: "flex-start", paddingVertical: 4, paddingHorizontal: 10, borderRadius: 99, backgroundColor: C.volt }}><T s={11} w={800} ls={0.08} c={C.night}>{profile?.proStatus === "suspended" ? "PAUSED" : profile?.proStatus === "approved" ? "VERIFIED PRO" : "NOT VERIFIED YET"}</T></View>
        </View>
      </View>
      <Tap onPress={profile?.isCustomer ? () => void switchMode("customer").catch((e) => Alert.alert(errorMessage(e))) : addCustomer} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16, minHeight: 64, borderRadius: 22, backgroundColor: C.white }}>
        <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: C.blue }} />
        <Icon name="swap" size={20} color={C.night} />
        <View style={{ flex: 1 }}><T w={700} c={C.night}>{profile?.isCustomer ? "Switch to Customer" : "Also book services?"}</T><T s={12} c={C.slate}>{profile?.isCustomer ? "Book services with the same account" : "Create a customer profile on this account"}</T></View>
        <Icon name="next" size={18} color={C.night} />
      </Tap>
      <Lbl c={C.pFaint}>Verification</Lbl>
      <View style={box}>
        {verif.map(([t, st], i) => (
          <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, borderBottomWidth: i < verif.length - 1 ? 1 : 0, borderBottomColor: C.p3 }}>
            <View style={{ width: 28, height: 28, borderRadius: 99, backgroundColor: st === "approved" ? C.volt : C.caution, alignItems: "center", justifyContent: "center" }}><Icon name={st === "approved" ? "check" : "clock"} size={14} color={C.night} width={3} /></View>
            <T s={14} w={700} flex>{t}</T><T s={12} c={C.pFaint}>{st === "approved" ? "Approved" : st === "rejected" ? "Needs a fix" : st === "missing" ? "Missing" : "In review"}</T>
          </View>
        ))}
      </View>
      {section("Availability", "/pro/availability")}
      <View style={box}>
        <View style={{ flexDirection: "row", gap: 6, paddingTop: 14, paddingBottom: 12 }}>
          {DAYS.map((d, i) => { const on = days.has(WD[i]!); return (
            <View key={d} style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: on ? C.volt : C.pNav, borderWidth: 1, borderColor: on ? C.volt : C.p3, alignItems: "center", justifyContent: "center" }}><T s={12} w={800} c={on ? C.night : C.pm}>{d}</T></View>
          ); })}
        </View>
        <Row style={{ minHeight: 52, borderTopWidth: 1, borderTopColor: C.p3 }}><T s={14}>Hours</T><T s={14} w={700}>{first ? `${hm(first.startTime)} – ${hm(first.endTime)}` : "Not set"}</T></Row>
        <Row style={{ minHeight: 52, borderTopWidth: 1, borderTopColor: C.p3 }}><T s={14}>Service area</T><T s={14} w={700}>{s?.homeBase.label ? `${s.homeBase.label} & nearby` : "Not set"}</T></Row>
      </View>
      {section("My rates", "/pro/rates")}
      <View style={box}>
        {(s?.rates ?? []).slice(0, 3).map((r, i, a) => (
          <Row key={r.serviceId} style={{ minHeight: 48, borderBottomWidth: i < a.length - 1 ? 1 : 0, borderBottomColor: C.p3 }}>
            <T s={14} w={700} flex lines={1}>{r.serviceName}</T><T s={14} w={800} c={C.volt}>{pesoWhole(r.priceCents)}{UNIT[r.priceUnit ?? "job"]}</T>
          </Row>
        ))}
        {s && !s.rates.length && <T s={14} c={C.pm} style={{ paddingVertical: 14 }}>Add your services and prices.</T>}
      </View>
      {section("Payout", "/pro/payout")}
      <View style={box}>
        <Row style={{ minHeight: 56 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="wallet" size={20} color={C.white} /><T s={14} w={700}>{s?.payoutAccount ? `${s.payoutAccount.type === "gcash" ? "GCash" : s.payoutAccount.bankName} •••• ${s.payoutAccount.last4}` : "No payout method"}</T></View>
          <Tap onPress={() => router.push(s?.payoutAccount ? "/pro/cash-out" : "/pro/payout")} style={{ minHeight: 44, justifyContent: "center" }}><T s={14} w={800} c={C.volt}>{s?.payoutAccount ? "Cash out" : "Add"}</T></Tap>
        </Row>
      </View>
      <View style={box}>
        {links.map(([icon, t, href, danger], i) => (
          <Tap key={t} onPress={() => router.push(href)} a11y={t} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, borderBottomWidth: i < links.length - 1 ? 1 : 0, borderBottomColor: C.p3 }}>
            <Icon name={icon} size={20} color={danger ? "#FF8A90" : C.white} />
            <T s={15} w={700} c={danger ? "#FF8A90" : C.white} flex>{t}</T>
            <Icon name="next" size={18} color={danger ? "#FF8A90" : C.white} />
          </Tap>
        ))}
      </View>
    </Screen>
  );
}
