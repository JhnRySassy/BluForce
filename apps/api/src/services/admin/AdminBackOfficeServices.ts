import type { PromoInput, ServiceInput } from "@bluforce/shared";
import type {
  ICatalogRepository,
  IDueRepository,
  ILedgerRepository,
  IPaymentRepository,
  IProfileRepository,
  IPromoRepository,
  IAuditRepository,
} from "../../repositories/interfaces";
import { BusinessRuleError, ConflictError } from "../../core/errors";
import type { IAuthAdmin } from "../../auth/AuthAdmin";
import type { AdminRole } from "@bluforce/shared";
import type { AuditService } from "../AuditService";

/** W7 · Payments & payouts (read side; approval lives in EarningsService). */
export class AdminFinanceService {
  constructor(
    private readonly payments: IPaymentRepository,
    private readonly ledger: ILedgerRepository,
    private readonly due: IDueRepository,
  ) {}
  listDues() {
    return this.due.listOwing();
  }
  listPayments(q: { page: number; pageSize: number; status?: string }) {
    return this.payments.list(q);
  }
  listRefunds(q: { page: number; pageSize: number }) {
    return this.payments.listRefunds(q);
  }
  listPayouts(q: { page: number; pageSize: number; status?: string }) {
    return this.ledger.listPayouts(q);
  }
}

/** W8 · Services & pricing, service areas. */
export class AdminCatalogService {
  constructor(
    private readonly catalog: ICatalogRepository,
    private readonly audit: AuditService,
  ) {}
  listServices() {
    return this.catalog.listServices({ includeInactive: true });
  }
  listAreas() {
    return this.catalog.listAreas({ includeInactive: true });
  }

  async createService(adminId: string, input: ServiceInput) {
    const slug = input.name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
    try {
      const s = await this.catalog.createService({ ...input, slug });
      await this.audit.record(adminId, "service.create", "service", s.id, {
        name: s.name,
      });
      return s;
    } catch {
      throw new ConflictError("A service with that name already exists.");
    }
  }
  async updateService(
    adminId: string,
    id: string,
    patch: Partial<ServiceInput>,
  ) {
    const s = await this.catalog.updateService(id, patch);
    await this.audit.record(
      adminId,
      "service.update",
      "service",
      id,
      patch as Record<string, unknown>,
    );
    return s;
  }
  async setAreaActive(adminId: string, id: string, isActive: boolean) {
    const a = await this.catalog.updateArea(id, { isActive });
    await this.audit.record(
      adminId,
      isActive ? "area.enable" : "area.disable",
      "service_area",
      id,
      { name: a.name },
    );
    return a;
  }
}

/** W9 · Promos & referrals. Promos are funded by BLUFORCE; pro earnings never change. */
export class AdminGrowthService {
  constructor(
    private readonly promos: IPromoRepository,
    private readonly audit: AuditService,
  ) {}
  list(q: { page: number; pageSize: number }) {
    return this.promos.list(q);
  }
  async create(adminId: string, input: PromoInput) {
    if (await this.promos.findByCode(input.code))
      throw new ConflictError("That code already exists.");
    if (input.kind === "percent" && input.value > 100)
      throw new BusinessRuleError(
        "invalid_percent",
        "A percentage can’t be more than 100.",
      );
    const p = await this.promos.create(
      {
        code: input.code,
        description: input.description,
        kind: input.kind,
        value: input.value,
        maxDiscountCents: input.maxDiscountCents ?? null,
        minSpendCents: input.minSpendCents ?? null,
        maxRedemptions: input.maxRedemptions ?? null,
        perUserLimit: input.perUserLimit,
        newCustomersOnly: input.newCustomersOnly,
        serviceId: input.serviceId ?? null,
        startsAt: input.startsAt,
        endsAt: input.endsAt ?? null,
      },
      adminId,
    );
    await this.audit.record(adminId, "promo.create", "promo", p.id, {
      code: p.code,
    });
    return p;
  }
  async setActive(adminId: string, id: string, isActive: boolean) {
    await this.promos.setActive(id, isActive);
    await this.audit.record(
      adminId,
      isActive ? "promo.resume" : "promo.pause",
      "promo",
      id,
    );
  }
}

/** W11 · Settings & team, audit log. */
export class AdminTeamService {
  constructor(
    private readonly profiles: IProfileRepository,
    private readonly authAdmin: IAuthAdmin,
    private readonly auditRepo: IAuditRepository,
    private readonly audit: AuditService,
    private readonly adminUrl: string,
  ) {}
  async members() {
    return (await this.profiles.listAdminMembers()).map((m) => ({
      userId: m.userId,
      role: m.role,
      fullName: m.profile?.fullName ?? null,
      email: m.profile?.email ?? null,
      createdAt: m.createdAt,
    }));
  }
  async invite(adminId: string, email: string, role: AdminRole) {
    const userId = await this.authAdmin.inviteByEmail(
      email,
      `${this.adminUrl}/auth/callback`,
    );
    await this.profiles.upsertAdminMember(userId, role, adminId);
    await this.audit.record(adminId, "team.invite", "admin_member", userId, {
      email,
      role,
    });
  }
  async setRole(adminId: string, userId: string, role: AdminRole) {
    if (userId === adminId)
      throw new BusinessRuleError(
        "self_role_change",
        "You can’t change your own role.",
      );
    await this.profiles.upsertAdminMember(userId, role, adminId);
    await this.audit.record(adminId, "team.role", "admin_member", userId, {
      role,
    });
  }
  async remove(adminId: string, userId: string) {
    if (userId === adminId)
      throw new BusinessRuleError("self_remove", "You can’t remove yourself.");
    await this.profiles.removeAdminMember(userId);
    await this.audit.record(adminId, "team.remove", "admin_member", userId);
  }
  auditLog(q: { page: number; pageSize: number }) {
    return this.auditRepo.list(q);
  }
}
