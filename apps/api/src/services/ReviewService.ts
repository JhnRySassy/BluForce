import type {
  IBookingRepository,
  IFavoriteRepository,
  IProRepository,
  IReviewRepository,
} from "../repositories/interfaces";
import {
  assertFound,
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
} from "../core/errors";
import type { PageQuery, Review } from "../domain/records";
import type { PaymentService } from "./PaymentService";
import type { AuditService } from "./AuditService";

/** Flags reviews for a human decision (W10): contact details (off-app dealing) and abusive words. */
export class ReviewModerator {
  private readonly contact = [
    /(\+?63|0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}/,
    /[\w.+-]+@[\w-]+\.[\w.]+/,
    /https?:\/\//i,
    /\b(call|text|message) me (directly|outside)\b/i,
  ];
  private readonly abusive = [
    /\bscam+er?s?\b/i,
    /\bputang\s?ina\b/i,
    /\bgago\b/i,
    /\btanga\b/i,
    /\bfuck/i,
    /\bshit\b/i,
  ];
  check(text: string | undefined | null): string | null {
    if (!text) return null;
    if (this.contact.some((r) => r.test(text))) return "Off-app contact";
    if (this.abusive.some((r) => r.test(text))) return "Abusive words";
    return null;
  }
}

/** Ratings both ways (H5, P5b), tips, pro replies (P7f) and moderation (W10). */
export class ReviewService {
  constructor(
    private readonly reviews: IReviewRepository,
    private readonly bookings: IBookingRepository,
    private readonly pros: IProRepository,
    private readonly payments: PaymentService,
    private readonly moderator: ReviewModerator,
    private readonly audit: AuditService,
    private readonly favorites?: IFavoriteRepository,
  ) {}

  async reviewPro(
    customerId: string,
    bookingId: string,
    input: {
      rating: number;
      comment?: string;
      tipCents: number;
      tags?: string[];
      favorite?: boolean;
    },
  ): Promise<{ checkoutUrl: string | null }> {
    const b = assertFound(await this.bookings.findById(bookingId), "Booking");
    if (b.customerId !== customerId)
      throw new ForbiddenError("That booking belongs to someone else.");
    if (!b.proId || !["COMPLETED", "PAID"].includes(b.status))
      throw new BusinessRuleError(
        "cannot_review",
        "You can rate once the job is done.",
      );
    if (await this.reviews.findByBooking(bookingId, "customer_to_pro"))
      throw new ConflictError("You already rated this job.");
    const flag = this.moderator.check(input.comment);
    await this.reviews.create({
      bookingId,
      authorId: customerId,
      subjectId: b.proId,
      direction: "customer_to_pro",
      rating: input.rating,
      comment: input.comment ?? null,
      tipCents: input.tipCents,
      status: flag ? "flagged" : "published",
      flagReason: flag,
      tags: input.tags ?? [],
    });
    if (input.favorite && this.favorites)
      await this.favorites.add(customerId, b.proId);
    await this.refreshRating(b.proId);
    let checkoutUrl: string | null = null;
    if (input.tipCents > 0)
      checkoutUrl = (await this.payments.charge(b, "tip", input.tipCents))
        .checkoutUrl;
    return { checkoutUrl };
  }

  async rateCustomer(
    proId: string,
    bookingId: string,
    input: { rating: number; comment?: string; tags?: string[] },
  ): Promise<void> {
    const b = assertFound(await this.bookings.findById(bookingId), "Job");
    if (b.proId !== proId)
      throw new ForbiddenError("This job isn’t assigned to you.");
    if (!["AWAITING_CONFIRMATION", "COMPLETED", "PAID"].includes(b.status))
      throw new BusinessRuleError(
        "cannot_review",
        "You can rate the customer after finishing the job.",
      );
    if (await this.reviews.findByBooking(bookingId, "pro_to_customer"))
      throw new ConflictError("You already rated this customer.");
    await this.reviews.create({
      bookingId,
      authorId: proId,
      subjectId: b.customerId,
      direction: "pro_to_customer",
      rating: input.rating,
      comment: input.comment ?? null,
      tipCents: 0,
      status: "published",
      flagReason: null,
      tags: input.tags ?? [],
    });
  }

  async reply(proId: string, reviewId: string, text: string): Promise<void> {
    const r = assertFound(await this.reviews.findById(reviewId), "Review");
    if (r.subjectId !== proId || r.direction !== "customer_to_pro")
      throw new ForbiddenError("You can only reply to reviews about you.");
    await this.reviews.update(reviewId, { reply: text });
  }

  listForPro(proId: string, q: PageQuery) {
    return this.reviews.listForSubject(proId, { ...q, publishedOnly: false });
  }
  list(q: PageQuery & { status?: string; direction?: string }) {
    return this.reviews.list(q);
  }

  async moderate(
    adminId: string,
    reviewId: string,
    action: "keep" | "hide",
  ): Promise<void> {
    const r = assertFound(await this.reviews.findById(reviewId), "Review");
    await this.reviews.update(reviewId, {
      status: action === "hide" ? "hidden" : "published",
    });
    if (r.direction === "customer_to_pro")
      await this.refreshRating(r.subjectId);
    await this.audit.record(adminId, `review.${action}`, "review", reviewId);
  }

  private async refreshRating(proId: string) {
    const agg = await this.reviews.aggregate(proId);
    await this.pros.updateProfile(proId, {
      ratingAvg: agg.avg,
      ratingCount: agg.count,
    });
  }
}
export type { Review };
