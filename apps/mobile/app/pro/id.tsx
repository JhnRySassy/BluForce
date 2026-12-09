import { router } from "expo-router";
import { View } from "react-native";
import { useApplication } from "@/hooks/useApplication";
import { hasDoc, useDocUpload } from "@/hooks/useDocUpload";
import { PButton, PCard, PError, PMut, PScreen, PText, PTop, Tips, UploadTile } from "@/components/pro";

/** P1a · Government ID + selfie (design: BF-T-ID) */
export default function GovernmentId() {
  const app = useApplication(); const { upload, busy, error } = useDocUpload();
  const docs = app.data?.documents;
  const idDone = hasDoc(docs, "government_id"); const selfieDone = hasDoc(docs, "selfie");
  return (
    <PScreen footer={<PButton title="Save and continue" disabled={!idDone || !selfieDone} onPress={() => router.back()} />}>
      <PTop title="Government ID" sub="Step 1 of 3" fallback="/pro/verify" />
      <PCard style={{ padding: 16, gap: 4 }}>
        <PText weight="bold">Accepted IDs</PText>
        <PMut size={13}>UMID, driver’s license, passport or PhilSys. It must be valid and not expired.</PMut>
      </PCard>
      <UploadTile icon="card-outline" title="Front of your ID" sub="Take photo" done={idDone} busy={busy === "government_id"} onPress={() => upload("government_id", "government_id")} />
      <UploadTile icon="person-circle-outline" title="Selfie with your ID" sub="Hold the ID next to your face" done={selfieDone} busy={busy === "selfie"} onPress={() => upload("selfie", "selfie", "camera")} />
      <Tips items={["Use good light and keep all four corners in frame.", "No glare, blur or filters.", "Your name must match your profile."]} />
      {error && <PError message={error} />}
      <View />
    </PScreen>
  );
}
