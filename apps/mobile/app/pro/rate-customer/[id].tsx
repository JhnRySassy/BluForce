import { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { useProJob } from "@/hooks/usePro";
import { firstName, pesoWhole } from "@/lib/format";
import { Btn, Card, Chip, ErrorNote, Field, In, Lbl, Row, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const TAGS = ["Friendly", "Clear access", "Respectful", "Ready on time", "Fair"];

/** P5b · Rate the customer (BF-T-RateCustomer) */
export default function RateCustomer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: b } = useProJob(id);
  const [stars, setStars] = useState(5); const [tags, setTags] = useState<string[]>([]); const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const home = () => router.dismissTo("/pro/home");
  async function submit() {
    setBusy(true); setErr(null);
    try { await pro.rateCustomer(id, { rating: stars, tags, ...(comment.trim() ? { comment: comment.trim() } : {}) }); void qc.invalidateQueries({ queryKey: ["pro-job", id] }); home(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title={`Rate ${firstName(b?.customer.fullName) || "the customer"}`} titleSize={26} sub="Only you and BLUFORCE see this" fallback="/pro/home" />
      <Card style={{ padding: 20, gap: 12 }}>
        <View accessibilityRole="adjustable" accessibilityLabel={`${stars} of 5 stars`} style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Tap key={n} a11y={`${n} star${n > 1 ? "s" : ""}`} onPress={() => setStars(n)} style={{ padding: 2 }}>
              <Icon name="star" size={40} color={n <= stars ? C.star : C.p3} fill={n <= stars ? C.star : "none"} />
            </Tap>
          ))}
        </View>
        <T s={14} c={C.pm} center>How was the job?</T>
      </Card>
      <Lbl>What went well?</Lbl>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{TAGS.map((t) => <Chip key={t} label={t} on={tags.includes(t)} onPress={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])} />)}</View>
      <Field label="Comment (optional)"><In value={comment} onChangeText={setComment} multiline placeholder="Anything we should know?" box={{ minHeight: 96 }} style={{ minHeight: 96 }} /></Field>
      <Card style={{ padding: 14 }}><Row><T>You earned</T><T s={20} w={700} c={C.volt}>{b ? pesoWhole(b.price.proEarningsCents) : "—"}</T></Row></Card>
      {err && <ErrorNote message={err} />}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title="Submit rating" loading={busy} onPress={submit} />
        <Tap onPress={home} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}><T s={14} w={800} c={C.pm}>Skip for now</T></Tap>
      </View>
    </Screen>
  );
}
