import { Linking, View } from "react-native";
import { useApplication, useDocUpload } from "@/hooks/usePro";
import type { DocumentKind } from "@/services/ProService";
import { Card, ErrorNote, Loading, Screen, T, Tap, Top } from "@/design/kit";
import { Icon } from "@/design/Icon";
import { C } from "@/design/tokens";

const NAMES: Record<string, string> = { government_id: "Government ID", selfie: "Selfie", nbi_clearance: "NBI clearance", certificate: "TESDA NC II", work_photo: "Work photos" };
const SUB: Record<string, string> = { government_id: "Face match passed", selfie: "Face match passed", nbi_clearance: "Reviewed by BLUFORCE", certificate: "Trade certificate", work_photo: "Shown on your profile" };

/** P7i · Documents (BF-T-Documents) */
export default function Documents() {
  const q = useApplication(); const { upload, busy, error } = useDocUpload();
  if (q.isLoading) return <Loading />;
  const latest = new Map<string, NonNullable<typeof q.data>["documents"][number]>();
  for (const d of q.data?.documents ?? []) if (d.type !== "selfie" && d.type !== "work_photo") latest.set(d.type, d);
  const docs = [...latest.values()];
  return (
    <Screen pad={[20, 20, 28]} gap={18} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <Top title="Documents" titleSize={26} fallback="/pro/me" />
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {docs.map((d, i) => {
          const expired = d.expiresAt ? new Date(d.expiresAt).getTime() < Date.now() : false;
          const fix = d.status === "rejected" || expired;
          const [tag, c] = fix ? ["UPDATE", C.caution] : d.status === "approved" ? ["APPROVED", C.pGreen] : ["IN REVIEW", C.caution];
          return (
            <Tap key={d.id} a11y={NAMES[d.type]} onPress={() => (fix ? void upload(d.type as DocumentKind) : d.url ? void Linking.openURL(d.url) : undefined)}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, borderBottomWidth: i < docs.length - 1 ? 1 : 0, borderBottomColor: C.p2 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: "#1F2A4D", alignItems: "center", justifyContent: "center" }}><Icon name="doc" size={22} color={C.volt} /></View>
              <View style={{ flex: 1 }}><T s={15} w={700}>{NAMES[d.type] ?? d.type}</T><T s={12} c={C.pm}>{busy === d.type ? "Uploading…" : fix ? d.note ?? "Please upload a new photo" : SUB[d.type]}</T></View>
              <T s={12} w={800} c={c}>{tag}</T>
            </Tap>
          );
        })}
      </Card>
      {error && <ErrorNote message={error} />}
      <Card style={{ padding: 16 }}><T s={14} lh={1.5} c={C.pm}>Keep your documents up to date to keep receiving jobs. We’ll remind you before one needs a refresh.</T></Card>
    </Screen>
  );
}
