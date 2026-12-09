import { useState } from "react";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApplicationDTO } from "@bluforce/shared";
import { api, errorMessage } from "@/lib/api";
import { pickImage, uploadToSignedUrl } from "@/lib/uploads";
import { Button, Card, ErrorBox, Header, Input, Notice, Pill, Row, Screen, Text } from "@/components/ui";

type DocType = "government_id" | "selfie" | "nbi_clearance" | "certificate";
const DOCS: { type: DocType; title: string; hint: string; camera?: boolean; expires?: boolean }[] = [
  { type: "government_id", title: "Government ID", hint: "UMID, driver’s license, passport or PhilSys ID — all corners visible.", expires: true },
  { type: "selfie", title: "Selfie", hint: "Your face, clear and well lit. No sunglasses or hat.", camera: true },
  { type: "nbi_clearance", title: "NBI clearance", hint: "Issued within the last 6 months.", expires: true },
  { type: "certificate", title: "Skills certificate", hint: "TESDA NC II or equivalent for your trade.", expires: true },
];

/** P1a · Upload documents to private storage via signed upload URLs. */
export default function Documents() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["application"], queryFn: () => api.get<ApplicationDTO>("/pro/application") });
  const [busy, setBusy] = useState<DocType | null>(null); const [err, setErr] = useState<string | null>(null);
  const [expiry, setExpiry] = useState<Record<string, string>>({});
  async function upload(d: (typeof DOCS)[number], source: "camera" | "library") {
    setErr(null);
    const exp = expiry[d.type]?.trim();
    if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) { setErr("Enter the expiry date as YYYY-MM-DD."); return; }
    try {
      const img = await pickImage(source);
      if (!img) return;
      setBusy(d.type);
      const signed = await api.post<{ path: string; token: string }>("/pro/application/documents/upload-url", { type: d.type, fileName: img.fileName, contentType: img.mimeType === "image/heic" ? "image/jpeg" : img.mimeType });
      const path = await uploadToSignedUrl("pro-documents", signed, img);
      await api.post("/pro/application/documents", { type: d.type, storagePath: path, expiresAt: exp || undefined });
      await qc.invalidateQueries({ queryKey: ["application"] });
    } catch (e) { setErr(errorMessage(e)); } finally { setBusy(null); }
  }
  return (
    <Screen>
      <Header title="Documents" onBack={() => router.back()} />
      <Notice>Your documents are stored privately and only seen by the BLUFORCE verification team.</Notice>
      {DOCS.map((d) => {
        const doc = q.data?.documents.filter((x) => x.type === d.type).at(-1);
        return (
          <Card key={d.type}>
            <Row justify="space-between"><Text variant="bodyBold">{d.title}</Text>{doc && <Pill tone={doc.status === "approved" ? "ok" : doc.status === "rejected" ? "bad" : "warn"} label={doc.status === "pending" ? "Uploaded" : doc.status} />}</Row>
            <Text variant="small" muted>{d.hint}</Text>
            {doc?.status === "rejected" && doc.note && <Notice tone="bad">{doc.note}</Notice>}
            {d.expires && <Input placeholder="Expiry date (YYYY-MM-DD, optional)" value={expiry[d.type] ?? ""} onChangeText={(v) => setExpiry({ ...expiry, [d.type]: v })} keyboardType="numbers-and-punctuation" />}
            <Row>
              <Button kind={doc ? "outline" : "accent"} title={doc ? "Retake" : "Take photo"} loading={busy === d.type} onPress={() => upload(d, "camera")} style={{ flex: 1 }} />
              {!d.camera && <Button kind="outline" title="Choose file" disabled={busy === d.type} onPress={() => upload(d, "library")} style={{ flex: 1 }} />}
            </Row>
          </Card>
        );
      })}
      {err && <ErrorBox message={err} />}
      <Button title="Done" onPress={() => router.back()} />
    </Screen>
  );
}
