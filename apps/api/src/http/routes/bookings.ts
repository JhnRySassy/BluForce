import { Router } from "express";
import { BookingListQuery, CancelBookingInput, CreateBookingInput, ExtraWorkDecisionInput, MessageInput, QuoteInput, ReportInput, RescheduleInput, ReviewInput } from "@bluforce/shared";
import { z } from "zod";
import type { Container } from "../../container";
import { uid } from "../middleware/auth";
import { param, parse } from "../middleware/errors";
import { safeExtension, uploadPath } from "../../core/uploads";

/** Customer booking flow (G1–I9) plus chat and reports shared with the pro. */
export function bookingRoutes(c: Container): Router {
  const r = Router();
  r.post("/quote", async (req, res) => { res.json(await c.bookings.quote(uid(req), parse(QuoteInput, req.body))); });
  r.post("/", async (req, res) => { res.status(201).json(await c.bookings.create(uid(req), parse(CreateBookingInput, req.body))); });
  r.get("/", async (req, res) => { const q = parse(BookingListQuery, req.query); res.json(await c.bookings.list(uid(req), q.scope, q.page, q.pageSize)); });
  r.post("/photos/upload-url", async (req, res) => {
    const b = parse(z.object({ fileName: z.string().min(1).max(120) }), req.body);
    res.json(await c.storage.createUploadUrl("job-photos", uploadPath(uid(req), safeExtension(b.fileName))));
  });
  r.get("/:id", async (req, res) => { res.json(await c.bookings.get(uid(req), param(req, "id"))); });
  r.get("/:id/cancel-preview", async (req, res) => { res.json(await c.bookings.cancelPreview(uid(req), param(req, "id"))); });
  r.post("/:id/cancel", async (req, res) => { res.json(await c.bookings.cancel(uid(req), param(req, "id"), parse(CancelBookingInput, req.body).reason)); });
  r.post("/:id/pay", async (req, res) => { res.json(await c.bookings.retryPayment(uid(req), param(req, "id"))); });
  r.post("/:id/reschedule/withdraw", async (req, res) => { res.json(await c.bookings.withdrawReschedule(uid(req), param(req, "id"))); });
  r.post("/:id/reschedule", async (req, res) => { res.json(await c.bookings.requestReschedule(uid(req), param(req, "id"), parse(RescheduleInput, req.body).proposedAt)); });
  r.post("/:id/extra-work/:requestId/decision", async (req, res) => { res.json(await c.bookings.decideExtraWork(uid(req), param(req, "id"), param(req, "requestId"), parse(ExtraWorkDecisionInput, req.body).approve)); });
  r.post("/:id/confirm", async (req, res) => { res.json(await c.bookings.confirmCompletion(uid(req), param(req, "id"))); });
  r.post("/:id/review", async (req, res) => { res.status(201).json(await c.reviews.reviewPro(uid(req), param(req, "id"), parse(ReviewInput, req.body))); });
  r.post("/:id/call", async (req, res) => { res.json(await c.bookings.call(uid(req), param(req, "id"))); });
  r.get("/:id/photo", async (req, res) => { res.json(await c.bookings.photoUrl(uid(req), param(req, "id"), parse(z.object({ path: z.string().min(3).max(300) }), req.query).path)); });
  r.get("/:id/messages", async (req, res) => { const m = await c.bookings.listMessages(uid(req), param(req, "id")); await c.account.inbox.markRead(uid(req), `booking:${param(req, "id")}`); res.json(m); });
  r.post("/:id/messages", async (req, res) => { res.status(201).json(await c.bookings.sendMessage(uid(req), param(req, "id"), parse(MessageInput, req.body).body)); });
  r.post("/:id/reports", async (req, res) => { res.status(201).json(await c.disputes.open(uid(req), param(req, "id"), parse(ReportInput, req.body))); });
  return r;
}
