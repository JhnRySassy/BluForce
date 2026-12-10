import { Router } from "express";
import { WaitlistInput } from "@bluforce/shared";
import { z } from "zod";
import type { Container } from "../../container";
import { param, parse } from "../middleware/errors";

const Point = z.object({ lat: z.coerce.number().optional(), lng: z.coerce.number().optional() });
const at = (q: z.infer<typeof Point>) => (q.lat !== undefined && q.lng !== undefined ? { lat: q.lat, lng: q.lng } : undefined);

/** Public catalog (no sign-in needed to browse). */
export function catalogRoutes(c: Container): Router {
  const r = Router();
  r.get("/categories", async (_req, res) => { res.json(await c.catalog.listCategories()); });
  r.get("/search", async (req, res) => { res.json(await c.catalog.search(parse(z.object({ q: z.string().max(80) }), req.query).q)); });
  r.get("/services/:id", async (req, res) => { res.json(await c.catalog.getServiceDetail(param(req, "id"))); });
  r.get("/top-pros", async (req, res) => { res.json(await c.catalog.topPros(at(parse(Point, req.query)))); });
  r.get("/nearby", async (req, res) => { const q = parse(z.object({ lat: z.coerce.number(), lng: z.coerce.number() }), req.query); res.json(await c.catalog.nearby(q.lat, q.lng)); });
  r.get("/pros/:id/reviews", async (req, res) => { const q = parse(z.object({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(20) }), req.query); res.json(await c.catalog.proReviews(param(req, "id"), q.page, q.pageSize)); });
  r.post("/waitlist", async (req, res) => { const b = parse(WaitlistInput, req.body); await c.catalog.joinWaitlist(b.email, b.lat, b.lng); res.status(201).end(); });
  r.get("/services/:id/pros", async (req, res) => { res.json(await c.catalog.listPros(param(req, "id"), at(parse(Point, req.query)))); });
  r.get("/pros/:id", async (req, res) => { res.json(await c.catalog.getPro(param(req, "id"), at(parse(Point, req.query)))); });
  /** Public marketplace rules the apps quote in copy (service fee, cancellation fee, accept window…). */
  r.get("/rules", async (_req, res) => {
    const s = await c.settings.get();
    res.json({ serviceFeeCents: s.serviceFeeCents, platformFeeBps: s.platformFeeBps, lateCancelFeeCents: s.lateCancelFeeCents, lateCancelWindowMinutes: s.lateCancelWindowMinutes, acceptWindowSeconds: s.acceptWindowSeconds, minCashOutCents: s.minCashOutCents, noShowWaitMinutes: s.noShowWaitMinutes, autoConfirmHours: s.autoConfirmHours });
  });
  r.get("/areas", async (_req, res) => { res.json(await c.catalog.listAreas()); });
  r.get("/coverage", async (req, res) => {
    const q = parse(z.object({ lat: z.coerce.number(), lng: z.coerce.number() }), req.query);
    const area = await c.catalog.coverageAt(q.lat, q.lng);
    res.json({ covered: Boolean(area), area: area?.name ?? null });
  });
  return r;
}
