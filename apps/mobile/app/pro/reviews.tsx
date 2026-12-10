import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReviewDTO } from "@bluforce/shared";
import { pro } from "@/services";
import { errorMessage } from "@/lib/api";
import { shortDate, shortName } from "@/lib/format";
import { Btn, Card, Empty, ErrorNote, In, Loading, Row, Screen, Sheet, Stars, T, Top } from "@/design/kit";
import { C } from "@/design/tokens";

/** P7f · My reviews (BF-T-Reviews) */
export default function Reviews() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pro-reviews"], queryFn: () => pro.reviews() });
  const [to, setTo] = useState<ReviewDTO | null>(null); const [text, setText] = useState("");
  const reply = useMutation({ mutationFn: () => pro.reply(to!.id, text.trim()), onSuccess: () => { setTo(null); setText(""); void qc.invalidateQueries({ queryKey: ["pro-reviews"] }); } });
  if (q.isLoading) return <Loading />;
  const r = q.data;
  const max = Math.max(1, r?.count ?? 0);
  return (
    <Screen pad={[20, 20, 28]} gap={18} refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      overlay={
        <Sheet visible={!!to} onClose={() => setTo(null)}>
          <T d s={24}>Reply to {shortName(to?.authorName)}</T>
          <T s={14} lh={1.5} c={C.pm}>Your reply is public on your profile. Keep it kind and short.</T>
          <In value={text} onChangeText={setText} multiline maxLength={500} placeholder="Thank you for booking!" box={{ minHeight: 110 }} style={{ minHeight: 110 }} autoFocus />
          {reply.error && <ErrorNote message={errorMessage(reply.error)} />}
          <Btn kind="volt" title="Post reply" disabled={!text.trim()} loading={reply.isPending} onPress={() => reply.mutate()} />
        </Sheet>
      }>
      <Top title="My reviews" titleSize={26} fallback="/pro/me" />
      <Card style={{ padding: 18 }}>
        <View style={{ flexDirection: "row", gap: 20, alignItems: "center" }}>
          <View style={{ alignItems: "center", gap: 4 }}>
            <T d s={44} lh={1}>{r?.count ? r.avg.toFixed(1) : "—"}</T>
            <Stars n={Math.round(r?.avg ?? 0)} size={14} gap={1} />
            <T s={12} c={C.pm}>{r?.count ?? 0} review{r?.count === 1 ? "" : "s"}</T>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            {([5, 4, 3, 2, 1] as const).map((n) => (
              <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <T s={12} style={{ width: 10 }}>{n}</T>
                <View style={{ flex: 1, height: 8, borderRadius: 99, backgroundColor: C.p2, overflow: "hidden" }}><View style={{ height: "100%", width: `${Math.round(((r?.distribution[n] ?? 0) / max) * 100)}%`, backgroundColor: C.volt }} /></View>
              </View>
            ))}
          </View>
        </View>
      </Card>
      {r?.items.length === 0 && <Empty icon="star" title="No reviews yet" body="Reviews from customers show up here after each job." />}
      {r?.items.map((x) => (
        <Card key={x.id} style={{ padding: 16, gap: 8 }}>
          <Row><T s={14} w={700}>{shortName(x.authorName)}</T><T s={12} c={C.pm}>{shortDate(x.createdAt)}</T></Row>
          <Stars n={x.rating} size={14} />
          {x.comment ? <T s={14} lh={1.55}>{x.comment}</T> : null}
          {x.reply ? <View style={{ padding: 12, borderRadius: 14, backgroundColor: C.pNav }}><T s={12} w={800} c={C.volt}>Your reply</T><T s={13} lh={1.5} c={C.pm}>{x.reply}</T></View> : null}
          <T s={12} w={700} c={C.pm}>{x.serviceName ?? "Service"}{!x.reply ? <T s={12} w={700} c={C.pm}> · <T s={12} w={700} c={C.volt} onPress={() => { setTo(x); setText(""); }}>Reply</T></T> : null}</T>
        </Card>
      ))}
    </Screen>
  );
}
