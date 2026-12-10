import type {
  IProfileRepository,
  IProRepository,
} from "../../repositories/interfaces";
import { assertFound, BusinessRuleError } from "../../core/errors";
import type { Clock } from "../../core/clock";
import type { DocumentType } from "../../domain/records";
import type { AuditService } from "../AuditService";
import type { NotificationService } from "../NotificationService";
import type { ProOnboardingService } from "../ProOnboardingService";

/** W2 · Pro verification. Approve → pro sees P1e; request resubmission → pro sees P1f. */
export class AdminVerificationService {
  constructor(
    private readonly pros: IProRepository,
    private readonly profiles: IProfileRepository,
    private readonly onboarding: ProOnboardingService,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async queue(page: number, pageSize: number) {
    const res = await this.pros.list({ page, pageSize, status: "submitted" });
    const inReview = await this.pros.list({
      page: 1,
      pageSize: 100,
      status: "in_review",
    });
    const all = [...inReview.items, ...res.items];
    return {
      items: all.map((p) => ({
        proId: p.userId,
        fullName: p.profile?.fullName ?? null,
        status: p.verificationStatus,
        submittedAt: p.submittedAt,
        quizScore: p.quizScore,
      })),
      total: res.total + inReview.total,
      page,
      pageSize,
    };
  }

  async detail(proId: string) {
    const pro = assertFound(await this.pros.findProfile(proId), "Application");
    if (pro.verificationStatus === "submitted")
      await this.pros.updateProfile(proId, { verificationStatus: "in_review" });
    return this.onboarding.getApplication(proId, true);
  }

  async approve(adminId: string, proId: string, note?: string) {
    const pro = assertFound(await this.pros.findProfile(proId), "Application");
    if (!["submitted", "in_review"].includes(pro.verificationStatus))
      throw new BusinessRuleError(
        "not_reviewable",
        "This application isn’t waiting for review.",
      );
    await this.pros.reviewDocuments(
      proId,
      "all",
      "approved",
      note ?? null,
      adminId,
    );
    await this.pros.updateProfile(proId, {
      verificationStatus: "approved",
      approvedAt: this.clock.now().toISOString(),
    });
    await this.profiles.update(proId, { isPro: true });
    await this.notifications.notify(proId, "pro_approved");
    await this.audit.record(adminId, "pro.approve", "pro", proId, { note });
    return this.onboarding.getApplication(proId, true);
  }

  async requestResubmission(
    adminId: string,
    proId: string,
    note: string,
    types: DocumentType[],
  ) {
    const pro = assertFound(await this.pros.findProfile(proId), "Application");
    if (!["submitted", "in_review"].includes(pro.verificationStatus))
      throw new BusinessRuleError(
        "not_reviewable",
        "This application isn’t waiting for review.",
      );
    await this.pros.reviewDocuments(proId, types, "rejected", note, adminId);
    await this.pros.updateProfile(proId, {
      verificationStatus: "action_needed",
    });
    await this.notifications.notify(proId, "pro_action_needed", { note });
    await this.audit.record(adminId, "pro.request_resubmission", "pro", proId, {
      note,
      types,
    });
    return this.onboarding.getApplication(proId, true);
  }
}
