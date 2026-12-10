import { View } from "react-native";
import { router } from "expo-router";
import { latestDoc, useApplication, useDocUpload } from "@/hooks/usePro";
import { Btn, Card, ErrorNote, Screen, T, Top } from "@/design/kit";
import { Ticks, UploadTile } from "@/design/pro";
import { C } from "@/design/tokens";

/** P1a · Government ID (BF-T-ID) — front, back and a selfie holding the ID. */
export default function GovId() {
  const app = useApplication(); const { upload, busy, error, previews } = useDocUpload();
  const ids = (app.data?.documents ?? []).filter((d) => d.type === "government_id" && d.status !== "rejected");
  const front = ids.length >= 1 || !!previews.front, back = ids.length >= 2 || !!previews.back;
  const selfie = (latestDoc(app.data, "selfie")?.status ?? "rejected") !== "rejected" || !!previews.selfie;
  return (
    <Screen pad={[20, 20, 28]} gap={18}>
      <Top title="Government ID" titleSize={26} sub="Step 1 of 3" fallback="/pro/verify" />
      <Card style={{ padding: 16, gap: 12 }}>
        <T w={700}>Accepted IDs</T>
        <T s={14} lh={1.5} c={C.pm}>UMID, driver’s license, passport or PhilSys. It must be valid and not expired.</T>
      </Card>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <UploadTile style={{ flex: 1 }} icon="camera" title="Front" sub="Take photo" done={front} uri={previews.front} busy={busy === "front"} onPress={() => upload("government_id", "front")} />
        <UploadTile style={{ flex: 1 }} icon="camera" title="Back" sub="Take photo" done={back} uri={previews.back} busy={busy === "back"} onPress={() => upload("government_id", "back")} />
      </View>
      <UploadTile icon="user" title="Selfie with your ID" sub="Hold the ID next to your face" done={selfie} uri={previews.selfie} busy={busy === "selfie"} onPress={() => upload("selfie", "selfie")} />
      <Ticks items={["Use good light and keep all four corners in frame.", "No glare, blur or filters.", "Your name must match your profile."]} />
      {error && <ErrorNote message={error} />}
      <View style={{ marginTop: "auto" }}><Btn kind="volt" title="Save and continue" disabled={!front || !selfie} onPress={() => router.back()} /></View>
    </Screen>
  );
}
