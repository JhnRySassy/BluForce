import { Router } from "express";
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
  r.get("/services/:id", async (req, res) => { res.json(await c.catalog.getService(param(req, "id"))); });
  r.get("/services/:id/pros", async (req, res) => { res.json(await c.catalog.listPros(param(req, "id"), at(parse(Point, req.query)))); });
  r.get("/pros/:id", async (req, res) => { res.json(await c.catalog.getPro(param(req, "id"), at(parse(Point, req.query)))); });
  r.get("/areas", async (_req, res) => { res.json(await c.catalog.listAreas()); });
  r.get("/coverage", async (req, res) => {
    const q = parse(z.object({ lat: z.coerce.number(), lng: z.coerce.number() }), req.query);
    const area = await c.catalog.coverageAt(q.lat, q.lng);
    res.json({ covered: Boolean(area), area: area?.name ?? null });
  });
  return r;
}
