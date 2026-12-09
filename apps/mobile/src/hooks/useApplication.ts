import { useQuery } from "@tanstack/react-query";
import type { ApplicationDTO } from "@bluforce/shared";
import { api } from "@/lib/api";

export const PASS_SCORE = 16;
export const useApplication = () => useQuery({ queryKey: ["application"], queryFn: () => api.get<ApplicationDTO>("/pro/application") });

export type StepState = "done" | "review" | "fix" | "todo";
/** Derives each checklist step's state from the application (shared by checklist, Pending and Action-needed). */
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
  const skills: StepState = certs.some((c) => c.status === "rejected") ? "fix" : a.skills.length && certs.length ? (submitted && certs.every((c) => c.status !== "approved") ? "review" : "done") : "todo";
  return {
    personal: (hasName ? "done" : "todo") as StepState,
    id: docState(["government_id", "selfie"]),
    nbi: docState(["nbi_clearance"]),
    skills,
    payout: (a.payoutAccountSet ? "done" : "todo") as StepState,
    training: (a.orientationDone && (a.quizScore ?? 0) >= PASS_SCORE ? "done" : "todo") as StepState,
  };
}
