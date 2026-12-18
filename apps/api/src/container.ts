import { PricingCalculator } from "@bluforce/shared";
import type { Env } from "./config/env";
import { SystemClock, type Clock } from "./core/clock";
import { FieldCipher } from "./core/crypto";
import { EventBus } from "./core/events";
import type { Logger } from "./core/logger";
import { createServiceClient, type Db } from "./infra/supabase";
import {
  AutoTokenVerifier,
  JwksTokenVerifier,
  SecretTokenVerifier,
  type TokenVerifier,
} from "./auth/TokenVerifier";
import { type IAuthAdmin, SupabaseAuthAdmin } from "./auth/AuthAdmin";
import { SupabaseProfileRepository } from "./repositories/ProfileRepository";
import { SupabaseAddressRepository } from "./repositories/AddressRepository";
import {
  SupabaseCatalogRepository,
  SupabaseSettingsRepository,
} from "./repositories/CatalogRepository";
import { SupabaseProRepository } from "./repositories/ProRepository";
import {
  SupabaseBookingRepository,
  SupabaseMessageRepository,
  SupabaseOfferRepository,
} from "./repositories/BookingRepository";
import {
  SupabaseDueRepository,
  SupabaseLedgerRepository,
  SupabasePaymentRepository,
  SupabasePromoRepository,
} from "./repositories/MoneyRepository";
import {
  SupabaseAuditRepository,
  SupabaseDisputeRepository,
  SupabaseNotificationRepository,
  SupabaseReviewRepository,
} from "./repositories/TrustRepository";
import {
  SupabaseDeviceRepository,
  SupabaseEmergencyContactRepository,
  SupabaseFavoriteRepository,
  SupabasePaymentMethodRepository,
  SupabaseReferralRepository,
  SupabaseSupportRepository,
  SupabaseChatReadRepository,
} from "./repositories/AccountRepository";
import { PaymentProviderRegistry } from "./providers/payments/PaymentProvider";
import { PayMongoProvider } from "./providers/payments/PayMongoProvider";
import {
  CashPaymentProvider,
  MockPaymentProvider,
} from "./providers/payments/LocalProviders";
import { ManualPayoutProvider } from "./providers/payouts/PayoutProvider";
import {
  ExpoPushChannel,
  LogChannel,
  type NotificationChannel,
  ResendEmailChannel,
  SemaphoreSmsChannel,
} from "./providers/notifications/channels";
import { StorageService } from "./providers/storage/StorageService";
import {
  DirectCallBridge,
  HotlineCallBridge,
} from "./providers/calls/CallBridge";
import { AuditService } from "./services/AuditService";
import { SettingsService } from "./services/SettingsService";
import { NotificationService } from "./services/NotificationService";
import { ProfileService } from "./services/ProfileService";
import { CatalogService } from "./services/CatalogService";
import { PricingService } from "./services/PricingService";
import { PaymentService } from "./services/PaymentService";
import { MatchingService } from "./services/MatchingService";
import { BookingPresenter } from "./services/BookingPresenter";
import { BookingService } from "./services/BookingService";
import { SettlementService } from "./services/SettlementService";
import { JobService } from "./services/JobService";
import { ReviewModerator, ReviewService } from "./services/ReviewService";
import { ProDisciplineService } from "./services/ProDisciplineService";
import { DisputeService } from "./services/DisputeService";
import { ProOnboardingService } from "./services/ProOnboardingService";
import { ProAccountService } from "./services/ProAccountService";
import { EarningsService } from "./services/EarningsService";
import { DueService } from "./services/DueService";
import { AdminOverviewService } from "./services/admin/AdminOverviewService";
import { AdminBookingService } from "./services/admin/AdminBookingService";
import { AdminVerificationService } from "./services/admin/AdminVerificationService";
import { AdminPeopleService } from "./services/admin/AdminPeopleService";
import {
  AdminCatalogService,
  AdminFinanceService,
  AdminGrowthService,
  AdminTeamService,
} from "./services/admin/AdminBackOfficeServices";
import { PreferenceService } from "./services/account/PreferenceService";
import { WalletService } from "./services/account/WalletService";
import { ReferralService } from "./services/account/ReferralService";
import { SafetyService } from "./services/account/SafetyService";
import { DeviceService } from "./services/account/DeviceService";
import { InboxService } from "./services/account/InboxService";
import { FavoriteService } from "./services/account/FavoriteService";
import { AccountSummaryService } from "./services/account/AccountSummaryService";
import { JobScheduler } from "./jobs/JobScheduler";
import { AccountDeletionJob, DocumentExpiryJob } from "./jobs/maintenance";

/**
 * Composition root: the only place that knows concrete classes. Everything else receives its
 * dependencies through constructors (Dependency Injection), which keeps services unit-testable.
 */
export class Container {
  readonly db: Db;
  readonly clock: Clock = new SystemClock();
  readonly events: EventBus;
  readonly verifier: TokenVerifier;
  readonly authAdmin: IAuthAdmin;
  readonly storage: StorageService;
  readonly repos;
  readonly audit: AuditService;
  readonly settings: SettingsService;
  readonly notifications: NotificationService;
  readonly profiles: ProfileService;
  readonly catalog: CatalogService;
  readonly payments: PaymentService;
  readonly matching: MatchingService;
  readonly bookings: BookingService;
  readonly settlement: SettlementService;
  readonly jobs: JobService;
  readonly reviews: ReviewService;
  readonly discipline: ProDisciplineService;
  readonly disputes: DisputeService;
  readonly onboarding: ProOnboardingService;
  readonly proAccount: ProAccountService;
  readonly earnings: EarningsService;
  readonly due: DueService;
  readonly admin;
  /** Customer & pro account screens (I3–I14, H7, P7m, P7i). */
  readonly account;
  readonly scheduler: JobScheduler;

  constructor(
    readonly env: Env,
    readonly log: Logger,
  ) {
    this.db = createServiceClient(
      env.SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
    );
    this.events = new EventBus(log);
    this.verifier = new AutoTokenVerifier(
      new JwksTokenVerifier(env.SUPABASE_URL),
      env.SUPABASE_JWT_SECRET
        ? new SecretTokenVerifier(env.SUPABASE_JWT_SECRET, env.SUPABASE_URL)
        : null,
    );
    this.authAdmin = new SupabaseAuthAdmin(this.db);
    this.storage = new StorageService(this.db);
    const cipher = new FieldCipher(env.DATA_ENCRYPTION_KEY);

    const repos = {
      profiles: new SupabaseProfileRepository(this.db),
      addresses: new SupabaseAddressRepository(this.db),
      catalog: new SupabaseCatalogRepository(this.db),
      settings: new SupabaseSettingsRepository(this.db),
      pros: new SupabaseProRepository(this.db),
      bookings: new SupabaseBookingRepository(this.db),
      offers: new SupabaseOfferRepository(this.db),
      messages: new SupabaseMessageRepository(this.db),
      payments: new SupabasePaymentRepository(this.db),
      ledger: new SupabaseLedgerRepository(this.db),
      due: new SupabaseDueRepository(this.db),
      promos: new SupabasePromoRepository(this.db),
      disputes: new SupabaseDisputeRepository(this.db),
      reviews: new SupabaseReviewRepository(this.db),
      notifications: new SupabaseNotificationRepository(this.db),
      audit: new SupabaseAuditRepository(this.db),
      favorites: new SupabaseFavoriteRepository(this.db),
      contacts: new SupabaseEmergencyContactRepository(this.db),
      devices: new SupabaseDeviceRepository(this.db),
      paymentMethods: new SupabasePaymentMethodRepository(this.db),
      referrals: new SupabaseReferralRepository(this.db),
      support: new SupabaseSupportRepository(this.db),
      chatReads: new SupabaseChatReadRepository(this.db),
    };
    this.repos = repos;

    // providers (Strategy pattern: choose implementations from config)
    const paymentProviders = [
      new CashPaymentProvider(),
      env.PAYMENTS_PROVIDER === "paymongo"
        ? new PayMongoProvider(
            env.PAYMONGO_SECRET_KEY,
            env.PAYMONGO_WEBHOOK_SECRET,
          )
        : new MockPaymentProvider(),
    ];
    const channels: NotificationChannel[] = [
      new ExpoPushChannel(
        env.EXPO_ACCESS_TOKEN,
        (t) => repos.notifications.removePushTokens(t),
        log,
      ),
      env.SEMAPHORE_API_KEY
        ? new SemaphoreSmsChannel(
            env.SEMAPHORE_API_KEY,
            env.SEMAPHORE_SENDER_NAME,
          )
        : new LogChannel("sms", log),
      env.RESEND_API_KEY
        ? new ResendEmailChannel(env.RESEND_API_KEY, env.EMAIL_FROM)
        : new LogChannel("email", log),
    ];

    // services
    this.audit = new AuditService(repos.audit, log);
    this.settings = new SettingsService(repos.settings, this.audit);
    this.notifications = new NotificationService(
      repos.notifications,
      repos.profiles,
      channels,
      log,
    );
    this.profiles = new ProfileService(
      repos.profiles,
      repos.pros,
      repos.addresses,
      repos.notifications,
      this.clock,
    );
    this.catalog = new CatalogService(
      repos.catalog,
      repos.pros,
      repos.reviews,
      repos.profiles,
      this.storage,
    );
    const pricing = new PricingService(
      repos.catalog,
      repos.pros,
      repos.promos,
      repos.bookings,
      this.settings,
      new PricingCalculator(),
      this.clock,
    );
    const paymentRegistry = new PaymentProviderRegistry(paymentProviders);
    this.payments = new PaymentService(
      repos.payments,
      repos.bookings,
      repos.profiles,
      paymentRegistry,
      this.events,
      this.notifications,
      { success: env.PAYMENT_SUCCESS_URL, cancel: env.PAYMENT_CANCEL_URL },
      log,
    );
    this.due = new DueService(
      repos.due,
      repos.ledger,
      this.settings,
      paymentRegistry,
      this.notifications,
      this.clock,
      log,
      { success: env.PAYMENT_SUCCESS_URL, cancel: env.PAYMENT_CANCEL_URL },
    );
    this.payments.onOtherPayments((provider, event) =>
      this.due.handleGatewayEvent(provider, event),
    );
    this.matching = new MatchingService(
      repos.bookings,
      repos.offers,
      repos.pros,
      repos.catalog,
      repos.profiles,
      this.settings,
      this.notifications,
      this.events,
      this.clock,
      log,
      this.due,
    );
    const presenter = new BookingPresenter(
      repos.bookings,
      repos.catalog,
      repos.profiles,
      repos.pros,
      repos.payments,
      repos.reviews,
      this.storage,
    );
    this.bookings = new BookingService(
      repos.bookings,
      repos.offers,
      repos.addresses,
      repos.pros,
      repos.profiles,
      repos.promos,
      repos.messages,
      this.catalog,
      pricing,
      this.payments,
      this.settings,
      this.notifications,
      presenter,
      this.storage,
      this.events,
      this.clock,
      env.CALL_MODE === "direct"
        ? new DirectCallBridge(env.SUPPORT_PHONE)
        : new HotlineCallBridge(env.SUPPORT_PHONE),
    );
    this.settlement = new SettlementService(
      repos.bookings,
      repos.ledger,
      repos.pros,
      this.payments,
      this.clock,
      log,
      this.due,
    );
    this.jobs = new JobService(
      repos.bookings,
      repos.offers,
      repos.catalog,
      repos.profiles,
      this.matching,
      presenter,
      this.notifications,
      this.storage,
      this.clock,
    );
    this.reviews = new ReviewService(
      repos.reviews,
      repos.bookings,
      repos.pros,
      this.payments,
      new ReviewModerator(),
      this.audit,
      repos.favorites,
    );
    this.discipline = new ProDisciplineService(
      repos.pros,
      this.notifications,
      this.audit,
      this.clock,
    );
    this.disputes = new DisputeService(
      repos.disputes,
      repos.bookings,
      repos.profiles,
      repos.pros,
      this.bookings,
      this.payments,
      this.settlement,
      this.settings,
      this.discipline,
      this.notifications,
      this.audit,
      this.clock,
    );
    this.onboarding = new ProOnboardingService(
      repos.pros,
      repos.profiles,
      this.storage,
      this.notifications,
      this.clock,
    );
    this.proAccount = new ProAccountService(
      repos.pros,
      repos.catalog,
      repos.bookings,
      repos.ledger,
      repos.reviews,
      cipher,
      this.clock,
      repos.profiles,
      repos.offers,
    );
    this.earnings = new EarningsService(
      repos.ledger,
      repos.pros,
      repos.disputes,
      this.settings,
      this.notifications,
      new ManualPayoutProvider(),
      cipher,
      this.audit,
      this.clock,
      repos.bookings,
      repos.catalog,
      repos.profiles,
      this.due,
      log,
    );
    this.account = {
      preferences: new PreferenceService(repos.profiles, this.notifications),
      wallet: new WalletService(
        repos.paymentMethods,
        repos.payments,
        repos.promos,
        this.clock,
      ),
      referrals: new ReferralService(
        repos.referrals,
        repos.profiles,
        repos.promos,
        repos.bookings,
        this.notifications,
      ),
      safety: new SafetyService(repos.contacts),
      devices: new DeviceService(repos.devices, repos.profiles),
      inbox: new InboxService(
        repos.bookings,
        repos.messages,
        repos.profiles,
        repos.support,
        repos.chatReads,
      ),
      favorites: new FavoriteService(
        repos.favorites,
        repos.pros,
        repos.profiles,
      ),
      summary: new AccountSummaryService(
        repos.bookings,
        repos.promos,
        repos.favorites,
        repos.addresses,
        repos.paymentMethods,
        this.clock,
      ),
    };
    this.admin = {
      overview: new AdminOverviewService(
        repos.bookings,
        repos.pros,
        repos.disputes,
        repos.ledger,
        repos.due,
        this.clock,
      ),
      bookings: new AdminBookingService(
        repos.bookings,
        repos.messages,
        repos.payments,
        presenter,
        this.bookings,
        this.matching,
        this.payments,
        this.audit,
        this.events,
      ),
      verification: new AdminVerificationService(
        repos.pros,
        repos.profiles,
        this.onboarding,
        this.notifications,
        this.audit,
        this.clock,
      ),
      people: new AdminPeopleService(
        repos.profiles,
        repos.pros,
        repos.bookings,
        repos.ledger,
        repos.promos,
        this.profiles,
        this.discipline,
        this.authAdmin,
        this.notifications,
        this.audit,
        this.clock,
      ),
      finance: new AdminFinanceService(repos.payments, repos.ledger, repos.due),
      catalog: new AdminCatalogService(repos.catalog, this.audit),
      growth: new AdminGrowthService(repos.promos, this.audit),
      team: new AdminTeamService(
        repos.profiles,
        this.authAdmin,
        repos.audit,
        this.audit,
        env.CORS_ORIGINS.split(",")[0] ?? "",
      ),
    };

    this.wireEvents();
    this.scheduler = new JobScheduler(log)
      .register("offer-expiry", 5_000, () => this.matching.expireDue())
      .register("auto-confirm", 5 * 60_000, () =>
        this.bookings.autoConfirmOverdue(),
      )
      .register("unpaid-bookings", 60_000, () => this.bookings.expireUnpaid())
      .register("stale-extra-work", 5 * 60_000, () =>
        this.bookings.expireStaleExtraWork(),
      )
      .register("stale-reschedules", 10 * 60_000, () =>
        this.bookings.expireStaleReschedules(),
      )
      .register("document-expiry", 24 * 3_600_000, () =>
        new DocumentExpiryJob(repos.pros, this.notifications, this.clock).run(),
      )
      .register("account-deletion", 24 * 3_600_000, () =>
        new AccountDeletionJob(
          repos.profiles,
          repos.addresses,
          this.authAdmin,
          this.clock,
        ).run(),
      );
  }

  /** Observer wiring between services that must not depend on each other directly. */
  private wireEvents(): void {
    this.events.on("payment.succeeded", async (e) => {
      if (e.purpose === "booking") await this.matching.start(e.bookingId);
      if (e.purpose === "tip") {
        const p = await this.repos.payments.findById(e.paymentId);
        if (p && p.provider !== "cash")
          await this.settlement.recordTip(e.bookingId, e.amountCents);
      }
    });
    this.events.on("booking.expired", async (e) => {
      const paid = await this.payments.paidTotal(e.bookingId);
      await this.payments.refund(e.bookingId, paid, "No pro available", null);
      await this.payments.voidPending(e.bookingId);
      await this.repos.promos.releaseRedemption(e.bookingId);
      const b = await this.repos.bookings.findById(e.bookingId);
      if (b && b.creditsAppliedCents > 0)
        await this.repos.promos.addCredit({
          userId: b.customerId,
          amountCents: b.creditsAppliedCents,
          reason: `Credits returned · ${b.code}`,
          createdBy: null,
          expiresAt: null,
        });
    });
    this.events.on("booking.completed", (e) =>
      this.settlement.settle(e.bookingId),
    );
    this.events.on("booking.completed", async (e) => {
      const b = await this.repos.bookings.findById(e.bookingId);
      if (b) await this.account.referrals.rewardIfFirstJob(b.customerId);
    });
  }
}
