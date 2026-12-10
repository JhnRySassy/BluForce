import { View } from "react-native";
import { router, type Href } from "expo-router";
import { useApplication } from "@/hooks/usePro";
import { Btn, Card, Loading, Screen, T } from "@/design/kit";
import { Disc } from "@/design/pro";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const NAME: Record<string, [string, Href]> = { government_id: ["Government ID", "/pro/id"], selfie: ["Selfie with your ID", "/pro/id"], nbi_clearance: ["NBI clearance", "/pro/nbi"], certificate: ["Certificate", "/pro/skills"], work_photo: ["Work photos", "/pro/skills"] };

/** P1f · One document needs a fix (BF-T-Rejected) */
export default function Rejected() {
  const q = useApplication();
  if (q.isLoading) return <Loading />;
  const latest = new Map<string, NonNullable<typeof q.data>["documents"][number]>();
  for (const d of q.data?.documents ?? []) latest.set(d.type, d);
  const bad = [...latest.values()].filter((d) => d.status === "rejected");
  const n = bad.length;
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <View style={{ alignItems: "center", gap: 14, paddingTop: 24, paddingHorizontal: 8, paddingBottom: 6 }}>
        <Disc icon="alert" bg="#3B1417" fg="#FF8A90" />
        <T d s={30} lh={1.08} center>{n > 1 ? `${n} documents need a fix` : "One document needs a fix"}</T>
        <T s={15} lh={1.55} c={C.pm} center style={{ maxWidth: 310 }}>The rest is approved. Update {n > 1 ? "these items" : "this item"} and we’ll review it again.</T>
      </View>
      {bad.map((d) => (
        <Card key={d.id} style={{ padding: 16, gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#3B1417", alignItems: "center", justifyContent: "center" }}><Icon name="doc" size={22} color="#FF8A90" /></View>
            <View style={{ flex: 1, gap: 4 }}><T w={700}>{NAME[d.type]?.[0] ?? d.type}</T><T s={14} lh={1.5} c={C.pm}>{d.note ?? "Please upload a clear copy."}</T></View>
          </View>
        </Card>
      ))}
      <View style={{ marginTop: "auto", gap: 10 }}>
        <Btn kind="volt" title="Upload again" onPress={() => router.push(NAME[bad[0]?.type ?? "nbi_clearance"]?.[1] ?? "/pro/verify")} />
        <Btn kind="pline" title="Contact support" onPress={() => router.push("/pro/help")} />
      </View>
    </Screen>
  );
}
