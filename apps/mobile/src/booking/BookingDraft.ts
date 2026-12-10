import type { PaymentMethod } from "@bluforce/shared";
import type { PickedImage } from "@/lib/uploads";

/**
 * Everything the customer picks between Service details (D) and Review & confirm (G4).
 * Immutable value object: every change returns a new draft, so React re-renders predictably.
 */
export class BookingDraft {
  constructor(
    readonly serviceId: string | null = null,
    readonly serviceName = "",
    readonly quantity = 1,
    readonly variant: string | null = null,
    readonly proId: string | null = null,
    readonly proName: string | null = null,
    readonly issues: readonly string[] = [],
    readonly note = "",
    readonly photos: readonly PickedImage[] = [],
    readonly asap = false,
    readonly scheduledAt: string | null = null,
    readonly addressId: string | null = null,
    readonly method: PaymentMethod = "gcash",
    readonly methodLabel = "",
    readonly promoCode: string | null = null,
  ) {}

  private with(p: Partial<{ -readonly [K in keyof BookingDraft]: BookingDraft[K] }>): BookingDraft {
    const v = { ...this, ...p };
    return new BookingDraft(v.serviceId, v.serviceName, v.quantity, v.variant, v.proId, v.proName, v.issues, v.note, v.photos, v.asap, v.scheduledAt, v.addressId, v.method, v.methodLabel, v.promoCode);
  }

  forService(id: string, name: string) { return id === this.serviceId ? this.with({ serviceName: name }) : new BookingDraft(id, name); }
  setQuantity(n: number) { return this.with({ quantity: Math.max(1, Math.min(10, n)) }); }
  setVariant(v: string | null) { return this.with({ variant: v }); }
  choosePro(id: string | null, name: string | null) { return this.with({ proId: id, proName: name }); }
  toggleIssue(issue: string) { return this.with({ issues: this.issues.includes(issue) ? this.issues.filter((i) => i !== issue) : [...this.issues, issue] }); }
  setNote(note: string) { return this.with({ note: note.slice(0, 300) }); }
  addPhoto(p: PickedImage) { return this.with({ photos: [...this.photos, p].slice(0, 6) }); }
  removePhoto(i: number) { return this.with({ photos: this.photos.filter((_, j) => j !== i) }); }
  setAsap(asap: boolean) { return this.with({ asap }); }
  setTime(iso: string | null) { return this.with({ scheduledAt: iso, asap: false }); }
  setAddress(id: string) { return this.with({ addressId: id }); }
  setMethod(m: PaymentMethod, label: string) { return this.with({ method: m, methodLabel: label }); }
  setPromo(code: string | null) { return this.with({ promoCode: code ? code.trim().toUpperCase() : null }); }

  /** I16 · Try again / Pick another time: start a new draft from an expired booking. */
  static fromBooking(b: { service: { id: string; name: string }; quantity: number; description: string; variant?: string | null; paymentMethod: string }, addressId: string | null): BookingDraft {
    const method = (["gcash", "card", "paymaya", "cash"].includes(b.paymentMethod) ? b.paymentMethod : "gcash") as PaymentMethod;
    return new BookingDraft(b.service.id, b.service.name, b.quantity, b.variant ?? null, null, null, [], b.description, [], true, null, addressId, method, "");
  }
  replace(next: BookingDraft) { return next; }

  /** "Not cooling · Water leaking — Bedroom unit drips…" sent to the pro as the job description. */
  get description(): string {
    const head = this.issues.join(" · ");
    return [head, this.note.trim()].filter(Boolean).join(" — ") || "No details given";
  }
  get detailsReady() { return this.issues.length > 0 || this.note.trim().length >= 5; }
  get scheduleReady() { return Boolean(this.addressId) && (this.asap || Boolean(this.scheduledAt)); }
}
