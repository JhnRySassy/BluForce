import type {
  IBookingRepository,
  ILedgerRepository,
  IProfileRepository,
  IPromoRepository,
  IProRepository,
} from "../../repositories/interfaces";
import { assertFound } from "../../core/errors";
import type { Clock } from "../../core/clock";
import type { IAuthAdmin } from "../../auth/AuthAdmin";
import type { AuditService } from "../AuditService";
import type { NotificationService } from "../NotificationService";
import type { ProDisciplineService } from "../ProDisciplineService";
import type { ProfileService } from "../ProfileService";

/** W5 · Customers and W6 · Pros. */
export class AdminPeopleService {
  constructor(
    private readonly profiles: IProfileRepository,
    private readonly pros: IProRepository,
    private readonly bookings: IBookingRepository,
    private readonly ledger: ILedgerRepository,
    private readonly promos: IPromoRepository,
    private readonly profileService: ProfileService,
    private readonly discipline: ProDisciplineService,
    private readonly authAdmin: IAuthAdmin,
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
    private readonly clock: Clock,
  ) {}

  async listPros(q: {
    page: number;
    pageSize: number;
    status?: string;
    search?: string;
  }) {
    const res = await this.pros.list(q);
    return {
      ...res,
      page: q.page,
      pageSize: q.pageSize,
      items: res.items.map((p) => ({
        id: p.userId,
        fullName: p.profile?.fullName ?? null,
        phone: p.profile?.phone ?? null,
        status: p.verificationStatus,
        isOnline: p.isOnline,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        completedJobs: p.completedJobs,
        acceptanceRate: p.offersReceived
          ? Math.round((p.offersAccepted / p.offersReceived) * 100)
          : null,
        suspendedUntil: p.suspendedUntil,
        warnings: p.warnings,
      })),
    };
  }

  async proDetail(proId: string) {
    const [pro, profile, docs, balance, payout] = await Promise.all([
      this.pros.findProfile(proId),
      this.profiles.findById(proId),
      this.pros.listDocuments(proId),
      this.ledger.balance(proId),
      this.pros.findPayoutAccount(proId),
    ]);
    const p = assertFound(pro, "Pro");
    const month = new Date(this.clock.now());
    month.setDate(1);
    month.setHours(0, 0, 0, 0);
    return {
      ...p,
      fullName: profile?.fullName ?? null,
      phone: profile?.phone ?? null,
      email: profile?.email ?? null,
      documents: docs.map((d) => ({
        type: d.type,
        status: d.status,
        expiresAt: d.expiresAt,
      })),
      balance,
      earnedThisMonthCents: await this.ledger.sumSince(proId, month, [
        "job",
        "extra_work",
        "tip",
      ]),
      payoutAccount: payout
        ? {
            type: payout.type,
            last4: payout.accountLast4,
            accountName: payout.accountName,
          }
        : null,
    };
  }

  suspendPro(adminId: string, proId: string, reason: string, days?: number) {
    return this.discipline.suspend(adminId, proId, reason, days);
  }
  unsuspendPro(adminId: string, proId: string) {
    return this.discipline.unsuspend(adminId, proId);
  }
  warnPro(adminId: string, proId: string, note: string) {
    return this.discipline.warn(adminId, proId, note);
  }

  async message(adminId: string, userId: string, body: string) {
    await this.notifications.notify(userId, "admin_message", { body });
    await this.audit.record(adminId, "user.message", "profile", userId);
  }

  async listCustomers(q: { page: number; pageSize: number; search?: string }) {
    const res = await this.profiles.list({ ...q, role: "customer" });
    const items = await Promise.all(
      res.items.map(async (p) => {
        const b = await this.bookings.list({
          customerId: p.id,
          page: 1,
          pageSize: 1,
        });
        return {
          id: p.id,
          fullName: p.fullName,
          email: p.email,
          phone: p.phone,
          status: p.status,
          bookings: b.total,
          createdAt: p.createdAt,
        };
      }),
    );
    return { items, total: res.total, page: q.page, pageSize: q.pageSize };
  }

  async customerDetail(userId: string) {
    const profile = assertFound(
      await this.profiles.findById(userId),
      "Customer",
    );
    const [bookings, credits] = await Promise.all([
      this.bookings.list({ customerId: userId, page: 1, pageSize: 20 }),
      this.promos.listActiveCredits(userId, this.clock.now()),
    ]);
    return {
      ...profile,
      creditsCents: credits.reduce(
        (s, c) => s + c.amountCents - c.consumedCents,
        0,
      ),
      bookings: bookings.items.map((b) => ({
        id: b.id,
        code: b.code,
        status: b.status,
        totalCents: b.totalCents,
        createdAt: b.createdAt,
      })),
      bookingCount: bookings.total,
    };
  }

  async addCredit(
    adminId: string,
    userId: string,
    amountCents: number,
    reason: string,
  ) {
    await this.promos.addCredit({
      userId,
      amountCents,
      reason,
      createdBy: adminId,
      expiresAt: null,
    });
    await this.notifications.notify(userId, "credit_added", {
      amount: amountCents,
    });
    await this.audit.record(adminId, "customer.credit", "profile", userId, {
      amountCents,
      reason,
    });
  }

  async signOutDevices(adminId: string, userId: string) {
    await this.profileService.signOutEverywhere(userId);
    await this.audit.record(adminId, "user.sign_out_all", "profile", userId);
  }

  async deactivate(adminId: string, userId: string) {
    await this.authAdmin.ban(userId, 24 * 365 * 100);
    await this.profiles.update(userId, { status: "deactivated" });
    await this.profileService.signOutEverywhere(userId);
    await this.audit.record(adminId, "user.deactivate", "profile", userId);
  }

  async reactivate(adminId: string, userId: string) {
    await this.authAdmin.unban(userId);
    await this.profiles.update(userId, { status: "active" });
    await this.audit.record(adminId, "user.reactivate", "profile", userId);
  }

  async scheduleDeletion(adminId: string, userId: string) {
    await this.profileService.requestDeletion(userId);
    await this.audit.record(
      adminId,
      "user.schedule_deletion",
      "profile",
      userId,
    );
  }
}
