import { useState } from "react";
import { Alert, Linking, Share, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BookingDTO } from "@bluforce/shared";
import { account } from "@/services";
import { errorMessage } from "@/lib/api";
import { shortName, when } from "@/lib/format";
import { Btn, Card, ErrorNote, Field, In, Lbl, Row, Screen, Sheet, T, Tap, Top, useDark } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

/** H7 · Safety center (customer) and P7m · Safety (pro): 911, share status, emergency contacts, tips, report. */
export function SafetyView({ booking, tips, reportHref, fallback }: { booking?: BookingDTO | null; tips: string[]; reportHref: string | null; fallback: string }) {
  const dark = useDark();
  const qc = useQueryClient();
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: () => account.contacts() });
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(""); const [relation, setRelation] = useState(""); const [phone, setPhone] = useState("");
  const add = useMutation({ mutationFn: () => account.addContact({ name: name.trim(), relation: relation.trim(), phone: phone.trim() }), onSuccess: () => { setAdding(false); setName(""); setRelation(""); setPhone(""); void qc.invalidateQueries({ queryKey: ["contacts"] }); } });
  const remove = useMutation({ mutationFn: (id: string) => account.removeContact(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["contacts"] }) });
  async function share() {
    const text = booking
      ? `My BLUFORCE job: ${booking.service.name} · ${dark ? `customer ${shortName(booking.customer.fullName)}` : `pro ${shortName(booking.pro?.fullName) || "being matched"}`} · ${when(booking.scheduledAt)} · ${booking.address.line1}, ${booking.address.city}. Booking #${booking.code}.`
      : "I’m on a BLUFORCE job right now. I’ll check in when it’s done.";
    await Share.share({ message: text });
  }
  const cardBg = dark ? C.p1 : C.white;
  return (
    <Screen pad={[20, 20, 20]} gap={18}
      overlay={
        <Sheet visible={adding} onClose={() => setAdding(false)}>
          <T d s={24}>Add a contact</T>
          <Field label="Name"><In value={name} onChangeText={setName} placeholder="Maria Dela Cruz" /></Field>
          <Field label="Relationship"><In value={relation} onChangeText={setRelation} placeholder="Mother" /></Field>
          <Field label="Mobile number"><In value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+63 917 123 4567" /></Field>
          {add.error && <ErrorNote message={errorMessage(add.error)} />}
          <Btn kind={dark ? "volt" : "dark"} title="Save contact" loading={add.isPending} disabled={name.trim().length < 2 || phone.replace(/\D/g, "").length < 7} onPress={() => add.mutate()} />
        </Sheet>
      }>
      <Top title={dark ? "Safety" : "Safety center"} titleSize={26} fallback={fallback} />
      <View style={{ borderRadius: 24, backgroundColor: C.red, padding: 20, gap: 12 }}>
        <T d s={24} lh={1.1} c={C.white}>In danger or an emergency?</T>
        <T s={14} lh={1.5} c="#FFE3E5">{dark ? "Leave first. Call local emergency services, then tell us." : "Call local emergency services first, then tell us."}</T>
        <Btn kind="white" textColor={C.red} title="Call 911" icon={<Icon name="phone" size={20} color={C.red} />} onPress={() => void Linking.openURL("tel:911")} />
      </View>
      <Card style={{ padding: 16, flexDirection: "row", gap: 12, alignItems: "center" }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: dark ? C.p2 : C.infoBg, alignItems: "center", justifyContent: "center" }}><Icon name="share" size={22} color={dark ? C.volt : C.blue} /></View>
        <View style={{ flex: 1 }}><T w={700}>Share my job status</T><T s={13} mut>Trusted contacts see your {dark ? "job" : "pro"}, time and address</T></View>
        <Tap onPress={share} style={{ minHeight: 44, justifyContent: "center" }}><T s={14} w={800} c={dark ? C.volt : C.blue}>Share</T></Tap>
      </Card>
      <Lbl>Emergency contacts</Lbl>
      <Card style={{ paddingHorizontal: 16 }}>
        {contacts.data?.map((c) => (
          <Row key={c.id} style={{ minHeight: 60, borderBottomWidth: 1, borderBottomColor: dark ? C.p2 : C.muteBg }}>
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <View style={{ width: 40, height: 40, borderRadius: 99, backgroundColor: dark ? C.p2 : C.infoBg, alignItems: "center", justifyContent: "center" }}><T d s={16} c={dark ? C.volt : C.blue}>{c.name[0]}</T></View>
              <View><T s={15} w={700}>{c.name}</T><T s={12} mut>{c.relation || c.phone}</T></View>
            </View>
            <Tap a11y={`Remove ${c.name}`} onPress={() => Alert.alert(`Remove ${c.name}?`, undefined, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => remove.mutate(c.id) }])}
              style={{ width: 44, height: 44, borderRadius: 999, backgroundColor: cardBg, borderWidth: 1, borderColor: dark ? C.p2 : C.line, alignItems: "center", justifyContent: "center" }}>
              <Icon name="trash" size={18} color={C.red} />
            </Tap>
          </Row>
        ))}
        <Tap onPress={() => setAdding(true)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56 }}>
          <Icon name="plus" size={20} color={dark ? C.volt : C.blue} /><T s={14} w={800} c={dark ? C.volt : C.blue}>Add a contact</T>
        </Tap>
      </Card>
      <Lbl>Good to know</Lbl>
      <Card style={{ padding: 16, gap: 12 }}>
        {tips.map((t) => <View key={t} style={{ flexDirection: "row", gap: 10 }}><Icon name="shieldPlain" size={20} color={dark ? C.volt : C.night} /><T s={14} lh={1.5} flex>{t}</T></View>)}
      </Card>
      {reportHref && (
        <Card onPress={() => router.push(reportHref as never)} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16, minHeight: 60 }}>
          <Icon name="flag" size={22} color={C.red} /><T w={700} c={C.red} flex>Report a safety concern</T><Icon name="next" size={18} color={C.red} />
        </Card>
      )}
    </Screen>
  );
}
