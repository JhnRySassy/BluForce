import { Router } from "express";
import { AdminCancelInput, AdminDecisionNote, AdminRefundInput, CreditInput, InviteMemberInput, MessageInput, ModerateReviewInput, Pagination, PromoInput, RequestResubmissionInput, ResolveDisputeInput, ServiceInput, SettingsInput, SuspendInput, ToggleInput, UpdateMemberInput } from "@bluforce/shared";
import { z } from "zod";
import type { Container } from "../../container";
import { can, uid } from "../middleware/auth";
import { param, parse } from "../middleware/errors";

/** Admin dashboard API (W1–W11). Every route is behind authenticate + requireAdmin (+ MFA) and a role permission. */
export function adminRoutes(c: Container): Router {
  const r = Router();
  const P = Pagination;

  r.get("/me", async (req, res) => { res.json({ ...(await c.profiles.getMe(uid(req))), adminRole: req.adminRole }); });
  r.get("/overview", can("read"), async (req, res) => { res.json(await c.admin.overview.get(parse(z.object({ range: z.enum(["today", "7d", "30d"]).default("7d") }), req.query).range)); });

  // bookings
  r.get("/bookings", can("read"), async (req, res) => { res.json(await c.admin.bookings.list(parse(P.extend({ filter: z.enum(["live", "disputed", "done"]).optional(), search: z.string().max(40).optional() }), req.query))); });
  r.get("/bookings/:id", can("read"), async (req, res) => { res.json(await c.admin.bookings.detail(param(req, "id"))); });
  r.post("/bookings/:id/cancel", can("bookings.manage"), async (req, res) => { const b = parse(AdminCancelInput, req.body); res.json(await c.admin.bookings.cancel(uid(req), param(req, "id"), b.reason, b.refund)); });
  r.post("/bookings/:id/refund", can("bookings.manage"), async (req, res) => { const b = parse(AdminRefundInput, req.body); res.json(await c.admin.bookings.refund(uid(req), param(req, "id"), b.amountCents, b.reason)); });
  r.post("/bookings/:id/reassign", can("bookings.manage"), async (req, res) => { res.json(await c.admin.bookings.reassign(uid(req), param(req, "id"))); });

  // disputes
  r.get("/disputes", can("read"), async (req, res) => { res.json(await c.disputes.list(parse(P.extend({ status: z.enum(["open", "resolved"]).optional(), type: z.enum(["dispute", "customer_report", "pro_report", "safety"]).optional() }), req.query))); });
  r.get("/disputes/:id", can("read"), async (req, res) => { res.json(await c.disputes.get(param(req, "id"))); });
  r.post("/disputes/:id/resolve", can("disputes.resolve"), async (req, res) => { res.json(await c.disputes.resolve(uid(req), param(req, "id"), parse(ResolveDisputeInput, req.body))); });

  // support inbox (customer / pro "Talk to us" chats)
  r.get("/support", can("read"), async (_req, res) => { res.json(await c.account.inbox.adminThreads()); });
  r.get("/support/:userId", can("read"), async (req, res) => { res.json(await c.account.inbox.supportThread(param(req, "userId"))); });
  r.post("/support/:userId/reply", can("bookings.manage"), async (req, res) => { res.status(201).json(await c.account.inbox.adminReply(uid(req), param(req, "userId"), parse(MessageInput, req.body).body)); });

  // verification
  r.get("/applications", can("pros.verify"), async (req, res) => { const q = parse(P, req.query); res.json(await c.admin.verification.queue(q.page, q.pageSize)); });
  r.get("/applications/:proId", can("pros.verify"), async (req, res) => { res.json(await c.admin.verification.detail(param(req, "proId"))); });
  r.post("/applications/:proId/approve", can("pros.verify"), async (req, res) => { res.json(await c.admin.verification.approve(uid(req), param(req, "proId"), parse(AdminDecisionNote, req.body).note)); });
  r.post("/applications/:proId/request-resubmission", can("pros.verify"), async (req, res) => { const b = parse(RequestResubmissionInput, req.body); res.json(await c.admin.verification.requestResubmission(uid(req), param(req, "proId"), b.note, b.documentTypes)); });

  // pros & customers
  r.get("/pros", can("read"), async (req, res) => { res.json(await c.admin.people.listPros(parse(P.extend({ status: z.string().optional(), search: z.string().max(60).optional() }), req.query))); });
  r.get("/pros/:id", can("read"), async (req, res) => { res.json(await c.admin.people.proDetail(param(req, "id"))); });
  r.post("/pros/:id/suspend", can("people.manage"), async (req, res) => { const b = parse(SuspendInput, req.body); await c.admin.people.suspendPro(uid(req), param(req, "id"), b.reason, b.days); res.status(204).end(); });
  r.post("/pros/:id/unsuspend", can("people.manage"), async (req, res) => { await c.admin.people.unsuspendPro(uid(req), param(req, "id")); res.status(204).end(); });
  r.post("/pros/:id/warn", can("people.manage"), async (req, res) => { await c.admin.people.warnPro(uid(req), param(req, "id"), parse(z.object({ note: z.string().min(3).max(500) }), req.body).note); res.status(204).end(); });
  r.post("/users/:id/message", can("people.manage"), async (req, res) => { await c.admin.people.message(uid(req), param(req, "id"), parse(z.object({ body: z.string().min(1).max(500) }), req.body).body); res.status(204).end(); });
  r.get("/customers", can("read"), async (req, res) => { res.json(await c.admin.people.listCustomers(parse(P.extend({ search: z.string().max(60).optional() }), req.query))); });
  r.get("/customers/:id", can("read"), async (req, res) => { res.json(await c.admin.people.customerDetail(param(req, "id"))); });
  r.post("/customers/:id/credits", can("promos.manage"), async (req, res) => { const b = parse(CreditInput, req.body); await c.admin.people.addCredit(uid(req), param(req, "id"), b.amountCents, b.reason); res.status(204).end(); });
  r.post("/users/:id/sign-out", can("people.manage"), async (req, res) => { await c.admin.people.signOutDevices(uid(req), param(req, "id")); res.status(204).end(); });
  r.post("/users/:id/deactivate", can("people.manage"), async (req, res) => { await c.admin.people.deactivate(uid(req), param(req, "id")); res.status(204).end(); });
  r.post("/users/:id/reactivate", can("people.manage"), async (req, res) => { await c.admin.people.reactivate(uid(req), param(req, "id")); res.status(204).end(); });
  r.post("/users/:id/delete", can("people.manage"), async (req, res) => { await c.admin.people.scheduleDeletion(uid(req), param(req, "id")); res.status(202).end(); });

  // money
  r.get("/payments", can("read"), async (req, res) => { res.json(await c.admin.finance.listPayments(parse(P.extend({ status: z.string().optional() }), req.query))); });
  r.get("/refunds", can("read"), async (req, res) => { res.json(await c.admin.finance.listRefunds(parse(P, req.query))); });
  r.get("/payouts", can("read"), async (req, res) => { res.json(await c.admin.finance.listPayouts(parse(P.extend({ status: z.string().optional() }), req.query))); });
  r.get("/dues", can("read"), async (_req, res) => { res.json(await c.admin.finance.listDues()); });
  r.post("/payouts/:id/approve", can("payouts.approve"), async (req, res) => { res.json(await c.earnings.approvePayout(uid(req), param(req, "id"))); });

  // catalog & settings
  r.get("/services", can("read"), async (_req, res) => { res.json(await c.admin.catalog.listServices()); });
  r.get("/categories", can("read"), async (_req, res) => { res.json(await c.repos.catalog.listCategories()); });
  r.post("/services", can("catalog.edit"), async (req, res) => { res.status(201).json(await c.admin.catalog.createService(uid(req), parse(ServiceInput, req.body))); });
  r.patch("/services/:id", can("catalog.edit"), async (req, res) => { res.json(await c.admin.catalog.updateService(uid(req), param(req, "id"), parse(ServiceInput.partial(), req.body))); });
  r.get("/areas", can("read"), async (_req, res) => { res.json(await c.admin.catalog.listAreas()); });
  r.patch("/areas/:id", can("catalog.edit"), async (req, res) => { res.json(await c.admin.catalog.setAreaActive(uid(req), param(req, "id"), parse(ToggleInput, req.body).isActive)); });
  r.get("/settings", can("read"), async (_req, res) => { res.json(await c.settings.get()); });
  r.patch("/settings", can("catalog.edit"), async (req, res) => { res.json(await c.settings.update(parse(SettingsInput, req.body), uid(req))); });

  // growth & quality
  r.get("/promos", can("read"), async (req, res) => { res.json(await c.admin.growth.list(parse(P, req.query))); });
  r.post("/promos", can("promos.manage"), async (req, res) => { res.status(201).json(await c.admin.growth.create(uid(req), parse(PromoInput, req.body))); });
  r.patch("/promos/:id", can("promos.manage"), async (req, res) => { await c.admin.growth.setActive(uid(req), param(req, "id"), parse(ToggleInput, req.body).isActive); res.status(204).end(); });
  r.get("/reviews", can("read"), async (req, res) => { res.json(await c.reviews.list(parse(P.extend({ status: z.enum(["published", "flagged", "hidden"]).optional(), direction: z.enum(["customer_to_pro", "pro_to_customer"]).optional() }), req.query))); });
  r.post("/reviews/:id/moderate", can("reviews.moderate"), async (req, res) => { await c.reviews.moderate(uid(req), param(req, "id"), parse(ModerateReviewInput, req.body).action); res.status(204).end(); });

  // team
  r.get("/team", can("read"), async (_req, res) => { res.json(await c.admin.team.members()); });
  r.post("/team", can("team.manage"), async (req, res) => { const b = parse(InviteMemberInput, req.body); await c.admin.team.invite(uid(req), b.email, b.role); res.status(201).end(); });
  r.patch("/team/:userId", can("team.manage"), async (req, res) => { await c.admin.team.setRole(uid(req), param(req, "userId"), parse(UpdateMemberInput, req.body).role); res.status(204).end(); });
  r.delete("/team/:userId", can("team.manage"), async (req, res) => { await c.admin.team.remove(uid(req), param(req, "userId")); res.status(204).end(); });
  r.get("/audit-log", can("read"), async (req, res) => { res.json(await c.admin.team.auditLog(parse(P, req.query))); });
  return r;
}
