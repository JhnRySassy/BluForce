import type { ApplicationDTO, BookingDTO, DueDTO, EarningsDTO, JobEarningsDTO, OfferDTO, Paged, PayoutDTO, ProDashboardDTO, ProSettingsDTO, ReviewsSummaryDTO } from "@bluforce/shared";
import type { ApiClient } from "@/lib/api";

export type DocumentKind = "government_id" | "selfie" | "nbi_clearance" | "certificate" | "work_photo";

/** BLUFORCE Pro: home & requests (P2–P3), jobs (P4–P5), earnings (P6) and settings (P7). */
export class ProService {
  constructor(private readonly api: ApiClient) {}
  // application (P0–P1h)
  application() { return this.api.get<ApplicationDTO>("/pro/application"); }
  documentUploadUrl(type: DocumentKind, fileName: string) {
    const ext = fileName.split(".").pop()?.toLowerCase();
    return this.api.post<{ path: string; token: string }>("/pro/application/documents/upload-url", { type, fileName, contentType: ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg" });
  }
  addDocument(type: DocumentKind, storagePath: string, expiresAt?: string) { return this.api.post<unknown>("/pro/application/documents", { type, storagePath, ...(expiresAt ? { expiresAt } : {}) }); }
  completeOrientation() { return this.api.post<unknown>("/pro/application/orientation"); }
  submitQuiz(answers: number[]) { return this.api.post<{ score: number; passed: boolean; passScore: number }>("/pro/application/quiz", { answers }); }
  submitApplication() { return this.api.post<unknown>("/pro/application/submit"); }

  dashboard() { return this.api.get<ProDashboardDTO>("/pro/dashboard"); }
  setStatus(online: boolean, at?: { lat: number; lng: number } | null) { return this.api.patch<unknown>("/pro/status", { online, ...(at ?? {}) }); }

  offers() { return this.api.get<OfferDTO[]>("/pro/offers"); }
  accept(offerId: string) { return this.api.post<BookingDTO>(`/pro/offers/${offerId}/accept`); }
  decline(offerId: string, reason?: string) { return this.api.post<void>(`/pro/offers/${offerId}/decline`, reason ? { reason } : {}); }

  jobs(scope: "upcoming" | "active" | "past") { return this.api.get<Paged<BookingDTO>>("/pro/jobs", { scope, page: 1, pageSize: 50 }); }
  job(id: string) { return this.api.get<BookingDTO>(`/pro/jobs/${id}`); }
  enRoute(id: string) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/en-route`); }
  arrive(id: string) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/arrive`); }
  start(id: string, startCode: string) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/start`, { startCode }); }
  beforePhotos(id: string, photoPaths: string[]) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/before-photos`, { photoPaths }); }
  extraWork(id: string, input: { description: string; amountCents: number; note?: string; photoPath?: string }) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/extra-work`, input); }
  withdrawExtraWork(id: string) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/extra-work/withdraw`); }
  complete(id: string, afterPhotoPaths: string[], checklist: string[]) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/complete`, { afterPhotoPaths, checklist }); }
  cancel(id: string, reason: string) { return this.api.post<void>(`/pro/jobs/${id}/cancel`, { reason }); }
  decideReschedule(id: string, accept: boolean) { return this.api.post<BookingDTO>(`/pro/jobs/${id}/reschedule/decision`, { accept }); }
  rateCustomer(id: string, input: { rating: number; comment?: string; tags: string[] }) { return this.api.post<void>(`/pro/jobs/${id}/rate-customer`, input); }
  photoUploadUrl(fileName: string) { return this.api.post<{ path: string; token: string }>("/pro/jobs/photos/upload-url", { fileName }); }
  report(id: string, input: { reason: string; details: string; photoPaths?: string[]; type?: "pro_report" | "safety" }) { return this.api.post<unknown>(`/bookings/${id}/reports`, { type: input.type ?? "pro_report", reason: input.reason, details: input.details, photoPaths: input.photoPaths ?? [] }); }

  earnings() { return this.api.get<EarningsDTO>("/pro/earnings"); }
  jobEarnings(bookingId: string) { return this.api.get<JobEarningsDTO>(`/pro/earnings/jobs/${bookingId}`); }
  payouts() { return this.api.get<Paged<PayoutDTO>>("/pro/payouts", { page: 1, pageSize: 50 }); }
  /** What the pro owes BLUFORCE from cash jobs, and paying it (GCash / bank checkout). */
  due() { return this.api.get<DueDTO>("/pro/due"); }
  payDue(method: "gcash" | "card" | "paymaya" = "gcash") { return this.api.post<{ checkoutUrl: string | null; status: "pending" | "paid" | "failed"; amountCents: number }>("/pro/due/pay", { method }); }
  cashOut(amountCents: number) { return this.api.post<PayoutDTO>("/pro/payouts", { amountCents }); }

  settings() { return this.api.get<ProSettingsDTO>("/pro/settings"); }
  updateProfile(patch: { fullName?: string; bio?: string; yearsExperience?: number; avatarUrl?: string }) { return this.api.patch<unknown>("/pro/profile", patch); }
  setRates(rates: { serviceId: string; priceCents: number }[]) { return this.api.put<void>("/pro/rates", { rates }); }
  setHomeBase(input: { label?: string; lat: number; lng: number; radiusKm: number }) { return this.api.put<void>("/pro/home-base", input); }
  setAvailability(input: { slots: { weekday: number; start: string; end: string }[]; breakStart?: string | null; breakEnd?: string | null; vacationMode?: boolean }) { return this.api.put<void>("/pro/availability", input); }
  setPayoutAccount(input: { type: "gcash"; accountName: string; mobileNumber: string } | { type: "bank"; accountName: string; bankName: string; accountNumber: string }) { return this.api.put<void>("/pro/payout-account", input); }
  reviews() { return this.api.get<ReviewsSummaryDTO>("/pro/reviews/summary", { page: 1, pageSize: 50 }); }
  reply(reviewId: string, text: string) { return this.api.post<void>(`/pro/reviews/${reviewId}/reply`, { text }); }
}
