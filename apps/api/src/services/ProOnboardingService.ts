import type { ApplicationDTO } from "@bluforce/shared";
import type {
  IProfileRepository,
  IProRepository,
} from "../repositories/interfaces";
import { assertFound, BusinessRuleError, ForbiddenError } from "../core/errors";
import type { Clock } from "../core/clock";
import type { DocumentType, ProProfile } from "../domain/records";
import type { StorageService } from "../providers/storage/StorageService";
import type { NotificationService } from "./NotificationService";

/** Answer key for the 20-question Pro standards quiz (P1h). Keep in sync with the app's question list. */
export const QUIZ_ANSWER_KEY = [
  1, 0, 2, 1, 3, 0, 2, 1, 0, 3, 2, 1, 0, 2, 1, 3, 0, 1, 2, 0,
] as const;
export const QUIZ_PASS_SCORE = 16;
const REQUIRED_DOCS: DocumentType[] = [
  "government_id",
  "selfie",
  "nbi_clearance",
];

/** Welcome → Get verified checklist (P0–P1h) → submit for review (P1d). */
export class ProOnboardingService {
  constructor(
    private readonly pros: IProRepository,
    private readonly profiles: IProfileRepository,
    private readonly storage: StorageService,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
  ) {}

  async getApplication(
    proId: string,
    withUrls = false,
  ): Promise<ApplicationDTO> {
    const [pro, profile, docs, rates, payout] = await Promise.all([
      this.pros.findProfile(proId),
      this.profiles.findById(proId),
      this.pros.listDocuments(proId),
      this.pros.listRates(proId),
      this.pros.findPayoutAccount(proId),
    ]);
    const p = assertFound(pro, "Pro application");
    const latest = new Map<string, (typeof docs)[number]>();
    for (const d of docs)
      if (!latest.has(d.type) || d.type === "certificate")
        latest.set(d.type === "certificate" ? d.id : d.type, d);
    return {
      proId,
      fullName: profile?.fullName ?? null,
      status: p.verificationStatus,
      submittedAt: p.submittedAt,
      documents: await Promise.all(
        [...latest.values()].map(async (d) => ({
          id: d.id,
          type: d.type,
          status: d.status,
          expiresAt: d.expiresAt,
          note: d.reviewerNote,
          url: withUrls
            ? await this.storage.createViewUrl("pro-documents", d.storagePath)
            : null,
        })),
      ),
      orientationDone: Boolean(p.orientationCompletedAt),
      quizScore: p.quizScore,
      payoutAccountSet: Boolean(payout),
      skills: rates.map((r) => r.serviceId),
    };
  }

  async createUploadUrl(proId: string, type: DocumentType, fileName: string) {
    await this.editable(proId);
    const ext =
      fileName
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "") || "jpg";
    return this.storage.createUploadUrl(
      "pro-documents",
      `${proId}/${type}-${Date.now()}.${ext}`,
    );
  }

  async addDocument(
    proId: string,
    type: DocumentType,
    storagePath: string,
    expiresAt?: string,
  ) {
    await this.editable(proId);
    if (!this.storage.ownsPath(proId, storagePath))
      throw new ForbiddenError("Invalid upload.");
    await this.pros.addDocument({
      proId,
      type,
      storagePath,
      expiresAt: expiresAt ?? null,
    });
    return this.getApplication(proId);
  }

  async completeOrientation(proId: string) {
    await this.editable(proId);
    await this.pros.updateProfile(proId, {
      orientationCompletedAt: this.clock.now().toISOString(),
    });
    return this.getApplication(proId);
  }

  async submitQuiz(proId: string, answers: number[]) {
    const pro = await this.editable(proId);
    if (!pro.orientationCompletedAt)
      throw new BusinessRuleError(
        "orientation_required",
        "Watch the orientation video first.",
      );
    const score = answers.reduce(
      (s, a, i) => s + (a === QUIZ_ANSWER_KEY[i] ? 1 : 0),
      0,
    );
    await this.pros.updateProfile(proId, {
      quizScore: score,
      quizPassedAt:
        score >= QUIZ_PASS_SCORE ? this.clock.now().toISOString() : null,
    });
    return {
      score,
      passed: score >= QUIZ_PASS_SCORE,
      passScore: QUIZ_PASS_SCORE,
    };
  }

  async submit(proId: string) {
    const pro = await this.editable(proId);
    const app = await this.getApplication(proId);
    const live = app.documents.filter((d) => d.status !== "rejected");
    const missing = REQUIRED_DOCS.filter(
      (t) => !live.some((d) => d.type === t),
    );
    if (!live.some((d) => d.type === "certificate"))
      missing.push("certificate");
    const problems = [
      ...missing.map((m) => `Upload your ${m.replace("_", " ")}`),
      ...(app.skills.length ? [] : ["Add at least one service and rate"]),
      ...(app.payoutAccountSet ? [] : ["Add a payout account"]),
      ...(pro.orientationCompletedAt ? [] : ["Watch the orientation"]),
      ...(pro.quizPassedAt ? [] : ["Pass the quiz"]),
    ];
    if (problems.length)
      throw new BusinessRuleError(
        "application_incomplete",
        "Finish every step before submitting.",
        { problems },
      );
    await this.pros.updateProfile(proId, {
      verificationStatus: "submitted",
      submittedAt: this.clock.now().toISOString(),
    });
    await this.notifications.notify(proId, "pro_application_submitted");
    return this.getApplication(proId);
  }

  private async editable(proId: string): Promise<ProProfile> {
    const pro = assertFound(
      await this.pros.findProfile(proId),
      "Pro application",
    );
    if (!["draft", "action_needed"].includes(pro.verificationStatus))
      throw new BusinessRuleError(
        "application_locked",
        "Your application is already under review.",
      );
    return pro;
  }
}
