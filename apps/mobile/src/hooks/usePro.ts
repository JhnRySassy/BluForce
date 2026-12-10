import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApplicationDTO } from "@bluforce/shared";
import { photos, pro } from "@/services";
import type { DocumentKind } from "@/services/ProService";
import { errorMessage } from "@/lib/api";

export const PASS_SCORE = 16;
export const useApplication = () => useQuery({ queryKey: ["application"], queryFn: () => pro.application() });
export const useProSettings = () => useQuery({ queryKey: ["pro-settings"], queryFn: () => pro.settings() });
export const useDashboard = () => useQuery({ queryKey: ["pro-dashboard"], queryFn: () => pro.dashboard(), refetchInterval: 30_000 });
export const useOffers = () => useQuery({ queryKey: ["pro-offers"], queryFn: () => pro.offers(), refetchInterval: 10_000 });
export const useEarnings = () => useQuery({ queryKey: ["pro-earnings"], queryFn: () => pro.earnings() });
export const useProJob = (id: string) => useQuery({ queryKey: ["pro-job", id], queryFn: () => pro.job(id), enabled: !!id, refetchInterval: 15_000 });

export type StepState = "done" | "review" | "fix" | "todo";
/** Each checklist step's state from the application (shared by P1 checklist, Pending and Action-needed). */
export function stepStates(a: ApplicationDTO, hasName: boolean) {
  const submitted = a.status !== "draft" && a.status !== "action_needed";
  const docState = (types: string[]): StepState => {
    const docs = types.map((t) => [...a.documents].reverse().find((d) => d.type === t));
    if (docs.some((d) => d?.status === "rejected")) return "fix";
    if (docs.some((d) => !d)) return "todo";
    if (docs.every((d) => d!.status === "approved")) return "done";
    return submitted ? "review" : "done";
  };
  const certs = a.documents.filter((d) => d.type === "certificate");
  const skills: StepState = certs.some((c) => c.status === "rejected") ? "fix" : a.skills.length ? (submitted && !certs.every((c) => c.status === "approved") && certs.length ? "review" : "done") : "todo";
  return {
    personal: (hasName ? "done" : "todo") as StepState,
    id: docState(["government_id", "selfie"]),
    nbi: docState(["nbi_clearance"]),
    skills,
    payout: (a.payoutAccountSet ? "done" : "todo") as StepState,
    training: (a.orientationDone && (a.quizScore ?? 0) >= PASS_SCORE ? "done" : "todo") as StepState,
  };
}

/** Photo → signed URL → private storage → registered on the application. */
export function useDocUpload() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  async function upload(type: DocumentKind, slot: string = type) {
    setError(null);
    try {
      const img = await photos.choose(type === "selfie" ? "Selfie with your ID" : "Add photo");
      if (!img) return false;
      setBusy(slot);
      const path = await photos.upload("pro-documents", img, (n) => pro.documentUploadUrl(type, n));
      await pro.addDocument(type, path);
      setPreviews((p) => ({ ...p, [slot]: img.uri }));
      await qc.invalidateQueries({ queryKey: ["application"] });
      return true;
    } catch (e) { setError(errorMessage(e)); return false; } finally { setBusy(null); }
  }
  return { upload, busy, error, previews };
}
export const latestDoc = (a: ApplicationDTO | undefined, type: string) => (a ? [...a.documents].reverse().find((d) => d.type === type) : undefined);
