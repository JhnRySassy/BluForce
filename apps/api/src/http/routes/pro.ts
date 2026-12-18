import { Router } from "express";
import { ArriveInput, AvailabilityInput, BeforePhotosInput, CancelBookingInput, CashOutInput, CompleteJobInput, DeclineOfferInput, ExtraWorkInput, HomeBaseInput, Pagination, PayoutAccountInput, ProAreasInput, ProProfileInput, ProRatesInput, ProStatusInput, QuizSubmitInput, RateCustomerInput, RescheduleDecisionInput, SubmitDocumentInput, UploadUrlInput } from "@bluforce/shared";
import { z } from "zod";
import type { Container } from "../../container";
import { uid } from "../middleware/auth";
import { param, parse } from "../middleware/errors";
import { safeExtension, uploadPath } from "../../core/uploads";

/** BLUFORCE Pro: application (P0–P1h), status, requests, jobs, earnings and settings (P2–P7). */
export function proRoutes(c: Container): Router {
  const r = Router();
  // application
  r.get("/application", async (req, res) => { res.json(await c.onboarding.getApplication(uid(req))); });
  r.post("/application/documents/upload-url", async (req, res) => { const b = parse(UploadUrlInput, req.body); res.json(await c.onboarding.createUploadUrl(uid(req), b.type, b.fileName)); });
  r.post("/application/documents", async (req, res) => { const b = parse(SubmitDocumentInput, req.body); res.status(201).json(await c.onboarding.addDocument(uid(req), b.type, b.storagePath, b.expiresAt)); });
  r.post("/application/orientation", async (req, res) => { res.json(await c.onboarding.completeOrientation(uid(req))); });
  r.post("/application/quiz", async (req, res) => { res.json(await c.onboarding.submitQuiz(uid(req), parse(QuizSubmitInput, req.body).answers)); });
  r.post("/application/submit", async (req, res) => { res.json(await c.onboarding.submit(uid(req))); });

  // home & status
  r.get("/dashboard", async (req, res) => { res.json(await c.proAccount.dashboard(uid(req))); });
  r.patch("/status", async (req, res) => { const b = parse(ProStatusInput, req.body); res.json(await c.proAccount.setStatus(uid(req), b.online, b)); });

  // requests
  r.get("/offers", async (req, res) => { res.json(await c.jobs.listOffers(uid(req))); });
  r.post("/offers/:id/accept", async (req, res) => { res.json(await c.jobs.accept(uid(req), param(req, "id"))); });
  r.post("/offers/:id/decline", async (req, res) => { await c.jobs.decline(uid(req), param(req, "id"), parse(DeclineOfferInput, req.body ?? {}).reason); res.status(204).end(); });

  // jobs
  r.get("/jobs", async (req, res) => { const q = parse(Pagination.extend({ scope: z.enum(["upcoming", "active", "past"]).default("active") }), req.query); res.json(await c.jobs.list(uid(req), q.scope, q.page, q.pageSize)); });
  r.post("/jobs/photos/upload-url", async (req, res) => {
    const b = parse(z.object({ fileName: z.string().min(1).max(120) }), req.body);
    res.json(await c.storage.createUploadUrl("job-photos", uploadPath(uid(req), safeExtension(b.fileName))));
  });
  r.get("/jobs/:id", async (req, res) => { res.json(await c.jobs.get(uid(req), param(req, "id"))); });
  r.post("/jobs/:id/en-route", async (req, res) => { res.json(await c.jobs.enRoute(uid(req), param(req, "id"))); });
  r.post("/jobs/:id/arrive", async (req, res) => { res.json(await c.jobs.arrive(uid(req), param(req, "id"))); });
  r.post("/jobs/:id/start", async (req, res) => { res.json(await c.jobs.start(uid(req), param(req, "id"), parse(ArriveInput, req.body).startCode)); });
  r.post("/jobs/:id/before-photos", async (req, res) => { res.json(await c.jobs.addBeforePhotos(uid(req), param(req, "id"), parse(BeforePhotosInput, req.body).photoPaths)); });
  r.post("/jobs/:id/extra-work", async (req, res) => { const b = parse(ExtraWorkInput, req.body); res.json(await c.jobs.requestExtraWork(uid(req), param(req, "id"), b.description, b.amountCents, { note: b.note, photoPath: b.photoPath })); });
  r.post("/jobs/:id/extra-work/withdraw", async (req, res) => { res.json(await c.jobs.withdrawExtraWork(uid(req), param(req, "id"))); });
  r.post("/jobs/:id/complete", async (req, res) => { const b = parse(CompleteJobInput, req.body); res.json(await c.jobs.complete(uid(req), param(req, "id"), b.afterPhotoPaths, b.checklist)); });
  r.post("/jobs/:id/cancel", async (req, res) => { await c.jobs.cancel(uid(req), param(req, "id"), parse(CancelBookingInput, req.body).reason); res.status(204).end(); });
  r.post("/jobs/:id/reschedule/decision", async (req, res) => { res.json(await c.jobs.decideReschedule(uid(req), param(req, "id"), parse(RescheduleDecisionInput, req.body).accept)); });
  r.post("/jobs/:id/rate-customer", async (req, res) => { await c.reviews.rateCustomer(uid(req), param(req, "id"), parse(RateCustomerInput, req.body)); res.status(201).end(); });

  // earnings
  r.get("/earnings", async (req, res) => { res.json(await c.earnings.summary(uid(req))); });
  r.get("/earnings/jobs/:bookingId", async (req, res) => { res.json(await c.earnings.jobEarnings(uid(req), param(req, "bookingId"))); });
  r.get("/earnings/history", async (req, res) => { const q = parse(Pagination, req.query); res.json(await c.earnings.history(uid(req), q.page, q.pageSize)); });
  // cash due (what the pro owes BLUFORCE from cash jobs)
  r.get("/due", async (req, res) => { res.json(await c.due.summary(uid(req))); });
  r.post("/due/pay", async (req, res) => {
    const m = (req.body as { method?: unknown } | undefined)?.method;
    const method = m === "card" || m === "paymaya" ? m : "gcash";
    const out = await c.due.startPayment(uid(req), method);
    res.status(201).json({ checkoutUrl: out.checkoutUrl, status: out.payment.status, amountCents: out.payment.amountCents });
  });
  r.post("/payouts", async (req, res) => { res.status(201).json(await c.earnings.cashOut(uid(req), parse(CashOutInput, req.body).amountCents)); });
  r.get("/payouts", async (req, res) => { const q = parse(Pagination, req.query); res.json(await c.earnings.listPayouts(uid(req), q.page, q.pageSize)); });

  // settings
  r.get("/settings", async (req, res) => { res.json(await c.proAccount.getSettings(uid(req))); });
  r.patch("/profile", async (req, res) => { res.json(await c.proAccount.updateProfile(uid(req), parse(ProProfileInput, req.body))); });
  r.put("/home-base", async (req, res) => { await c.proAccount.setHomeBase(uid(req), parse(HomeBaseInput, req.body)); res.status(204).end(); });
  r.put("/rates", async (req, res) => { await c.proAccount.setRates(uid(req), parse(ProRatesInput, req.body).rates); res.status(204).end(); });
  r.put("/areas", async (req, res) => { await c.proAccount.setAreas(uid(req), parse(ProAreasInput, req.body).areaIds); res.status(204).end(); });
  r.put("/availability", async (req, res) => { const b = parse(AvailabilityInput, req.body); await c.proAccount.setAvailability(uid(req), b.slots, { breakStart: b.breakStart, breakEnd: b.breakEnd, vacationMode: b.vacationMode }); res.status(204).end(); });
  r.put("/payout-account", async (req, res) => { await c.proAccount.setPayoutAccount(uid(req), parse(PayoutAccountInput, req.body)); res.status(204).end(); });
  r.get("/reviews/summary", async (req, res) => { const q = parse(Pagination, req.query); res.json(await c.catalog.proReviews(uid(req), q.page, q.pageSize)); });
  r.get("/reviews", async (req, res) => { const q = parse(Pagination, req.query); res.json(await c.proAccount.listReviews(uid(req), q.page, q.pageSize)); });
  r.post("/reviews/:id/reply", async (req, res) => { await c.reviews.reply(uid(req), param(req, "id"), parse(z.object({ text: z.string().trim().min(1).max(500) }), req.body).text); res.status(204).end(); });
  return r;
}
