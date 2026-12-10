import { View } from "react-native";
import { router } from "expo-router";
import { latestDoc, useApplication, useDocUpload } from "@/hooks/usePro";
import { Btn, Card, ErrorNote, Screen, T, Top } from "@/design/kit";
import { Ticks, UploadTile } from "@/design/pro";
import { C } from "@/design/tokens";

/** P1b · NBI clearance (BF-T-NBI) */
export default function Nbi() {
  const app = useApplication(); const { upload, busy, error, previews } = useDocUpload();
  const doc = latestDoc(app.data, "nbi_clearance");
  const has = (!!doc && doc.status !== "rejected") || !!previews.nbi_clearance;
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="NBI clearance" titleSize={26} sub="Step 2 of 3" fallback="/pro/verify" />
      <UploadTile icon="doc" title="Upload your NBI clearance" sub="Photo or PDF" done={has} uri={previews.nbi_clearance} busy={!!busy} onPress={() => upload("nbi_clearance")} />
      <Ticks items={["Use a recent, valid clearance.", "Every line of text must be readable.", "The name must match your ID."]} />
      <Card style={{ padding: 16, gap: 12 }}>
        <T w={700}>Don’t have one yet?</T>
        <T s={14} lh={1.5} c={C.pm}>You can apply online with NBI and upload it here later. We’ll save your progress.</T>
      </Card>
      {error && <ErrorNote message={error} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save and continue" onPress={() => router.back()} /></View>
    </Screen>
  );
}
