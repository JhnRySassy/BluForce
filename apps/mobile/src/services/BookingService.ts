import type { BookingDTO, CreateBookingInput, DisputeDTO, MessageDTO, Paged, PriceDTO, QuoteInput } from "@bluforce/shared";
import type { ApiClient } from "@/lib/api";

export type ReportType = "dispute" | "customer_report" | "pro_report" | "safety";

/** Customer bookings: quote → book (G1–G4) → track (H) → confirm, rate, report, cancel, reschedule (I). */
export class BookingService {
  constructor(private readonly api: ApiClient) {}
  quote(input: Partial<QuoteInput> & { serviceId: string }) { return this.api.post<PriceDTO>("/bookings/quote", input); }
  create(input: Omit<CreateBookingInput, "useCredits"> & { useCredits?: boolean }) { return this.api.post<{ booking: BookingDTO; checkoutUrl: string | null }>("/bookings", input); }
  list(scope: "active" | "past" | "all", pageSize = 50) { return this.api.get<Paged<BookingDTO>>("/bookings", { scope, page: 1, pageSize }); }
  get(id: string) { return this.api.get<BookingDTO>(`/bookings/${id}`); }
  cancelPreview(id: string) { return this.api.get<{ feeCents: number; canCancel: boolean; windowMinutes: number; lateFeeCents: number }>(`/bookings/${id}/cancel-preview`); }
  cancel(id: string, reason: string) { return this.api.post<BookingDTO>(`/bookings/${id}/cancel`, { reason }); }
  reschedule(id: string, proposedAt: string) { return this.api.post<BookingDTO>(`/bookings/${id}/reschedule`, { proposedAt }); }
  retryPayment(id: string) { return this.api.post<{ booking: BookingDTO; checkoutUrl: string | null }>(`/bookings/${id}/pay`); }
  withdrawReschedule(id: string) { return this.api.post<BookingDTO>(`/bookings/${id}/reschedule/withdraw`); }
  decideExtraWork(id: string, requestId: string, approve: boolean) { return this.api.post<{ booking: BookingDTO; checkoutUrl: string | null }>(`/bookings/${id}/extra-work/${requestId}/decision`, { approve }); }
  confirm(id: string) { return this.api.post<BookingDTO>(`/bookings/${id}/confirm`); }
  review(id: string, input: { rating: number; comment?: string; tipCents: number; tags: string[]; favorite: boolean }) { return this.api.post<{ checkoutUrl: string | null }>(`/bookings/${id}/review`, input); }
  messages(id: string) { return this.api.get<MessageDTO[]>(`/bookings/${id}/messages`); }
  send(id: string, body: string) { return this.api.post<MessageDTO>(`/bookings/${id}/messages`, { body }); }
  report(id: string, input: { type: ReportType; reason: string; details: string; photoPaths?: string[] }) { return this.api.post<DisputeDTO>(`/bookings/${id}/reports`, input); }
  call(id: string) { return this.api.post<{ dial: string; masked: boolean }>(`/bookings/${id}/call`); }
  photoUrl(id: string, path: string) { return this.api.get<{ url: string | null }>(`/bookings/${id}/photo`, { path }); }
  photoUploadUrl(fileName: string) { return this.api.post<{ path: string; token: string }>("/bookings/photos/upload-url", { fileName }); }
}
