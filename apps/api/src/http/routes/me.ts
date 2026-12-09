import { Router } from "express";
import { AddressInput, EnableRoleInput, Pagination, PushTokenInput, UpdateProfileInput } from "@bluforce/shared";
import { z } from "zod";
import type { Container } from "../../container";
import { uid } from "../middleware/auth";
import { param, parse } from "../middleware/errors";

/** The signed-in user's account (profile, roles, addresses, devices, notifications). */
export function meRoutes(c: Container): Router {
  const r = Router();
  r.get("/", async (req, res) => { res.json(await c.profiles.getMe(uid(req))); });
  r.patch("/", async (req, res) => { res.json(await c.profiles.update(uid(req), parse(UpdateProfileInput, req.body))); });
  r.post("/roles", async (req, res) => { res.json(await c.profiles.enableRole(uid(req), parse(EnableRoleInput, req.body).role)); });
  r.post("/push-tokens", async (req, res) => { const b = parse(PushTokenInput, req.body); await c.profiles.registerPushToken(uid(req), b.token, b.platform); res.status(204).end(); });
  r.post("/sign-out-everywhere", async (req, res) => { await c.profiles.signOutEverywhere(uid(req)); res.status(204).end(); });
  r.delete("/", async (req, res) => { await c.profiles.requestDeletion(uid(req)); res.status(202).json({ message: "Your account will be deleted in 30 days." }); });

  r.get("/addresses", async (req, res) => { res.json(await c.profiles.listAddresses(uid(req))); });
  r.post("/addresses", async (req, res) => {
    const input = parse(AddressInput, req.body);
    const area = await c.catalog.coverageAt(input.lat, input.lng);
    res.status(201).json({ address: await c.profiles.addAddress(uid(req), input), covered: Boolean(area), area: area?.name ?? null });
  });
  r.patch("/addresses/:id", async (req, res) => { res.json(await c.profiles.updateAddress(uid(req), param(req, "id"), parse(AddressInput.partial(), req.body))); });
  r.delete("/addresses/:id", async (req, res) => { await c.profiles.deleteAddress(uid(req), param(req, "id")); res.status(204).end(); });

  r.get("/notifications", async (req, res) => { const q = parse(Pagination, req.query); res.json({ ...(await c.notifications.list(uid(req), q)), ...q }); });
  r.post("/notifications/read", async (req, res) => {
    const b = parse(z.object({ ids: z.array(z.uuid()).optional() }), req.body);
    await c.notifications.markRead(uid(req), b.ids ?? "all"); res.status(204).end();
  });
  r.get("/credits", async (req, res) => {
    const credits = await c.repos.promos.listActiveCredits(uid(req), new Date());
    res.json({ totalCents: credits.reduce((s, x) => s + x.amountCents - x.consumedCents, 0), credits });
  });
  return r;
}
