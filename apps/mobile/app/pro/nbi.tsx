import { router } from "expo-router";
import { useApplication } from "@/hooks/useApplication";
import { hasDoc, useDocUpload } from "@/hooks/useDocUpload";
import { PButton, PCard, PError, PMut, PScreen, PText, PTop, Tips, UploadTile } from "@/components/pro";

/** P1b · NBI clearance (design: BF-T-NBI) */
export default function Nbi() {
  const app = useApplication(); const { upload, busy, error } = useDocUpload();
  const done = hasDoc(app.data?.documents, "nbi_clearance");
  return (
    <PScreen footer={<PButton title={done ? "Save and continue" : "Save and finish later"} onPress={() => router.back()} />}>
      <PTop title="NBI clearance" sub="Step 2 of 3" fallback="/pro/verify" />
      <UploadTile icon="cloud-upload-outline" title="Upload your NBI clearance" sub="Photo or PDF" done={done} busy={busy === "nbi_clearance"} onPress={() => upload("nbi_clearance")} style={{ minHeight: 160 }} />
      <Tips items={["Use a recent, valid clearance.", "Every line of text must be readable.", "The name must match your ID."]} />
      <PCard style={{ padding: 16, gap: 4 }}>
        <PText weight="bold">Don’t have one yet?</PText>
        <PMut size={13}>You can apply online with NBI and upload it here later. We’ll save your progress.</PMut>
      </PCard>
      {error && <PError message={error} />}
    </PScreen>
  );
}
