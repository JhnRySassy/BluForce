import { Router } from "express";
import { AddressInput, ApplyReferralInput, DeviceInput, EmergencyContactInput, EnableRoleInput, MessageInput, Pagination, PaymentMethodInput, PreferencesInput, PushTokenInput, UpdateProfileInput } from "@bluforce/shared";
import { z } from "zod";
import type { Container } from "../../container";
import { sessionOf, uid } from "../middleware/auth";
import { param, parse } from "../middleware/errors";
import { safeExtension, uploadPath } from "../../core/uploads";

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
  // I3 · Me
  r.get("/summary", async (req, res) => { res.json(await c.account.summary.get(uid(req))); });
  r.post("/avatar/upload-url", async (req, res) => {
    const b = parse(z.object({ fileName: z.string().min(1).max(120) }), req.body);
    const up = await c.storage.createUploadUrl("avatars", uploadPath(uid(req), safeExtension(b.fileName), "avatar-"));
    res.json({ ...up, publicUrl: c.storage.publicUrl("avatars", up.path) });
  });
  // I13 / I14 / P7i · preferences, I14 · download my data
  r.get("/preferences", async (req, res) => { res.json(await c.account.preferences.get(uid(req))); });
  r.patch("/preferences", async (req, res) => { res.json(await c.account.preferences.update(uid(req), parse(PreferencesInput, req.body))); });
  r.post("/export", async (req, res) => { await c.account.preferences.requestDataExport(uid(req)); res.status(202).end(); });
  // I7 · Refer & earn
  r.get("/referral", async (req, res) => { res.json(await c.account.referrals.summary(uid(req))); });
  r.post("/referral/apply", async (req, res) => { await c.account.referrals.apply(uid(req), parse(ApplyReferralInput, req.body).code); res.status(204).end(); });
  // I4 / I10 / I20 · wallet, payment methods, promos
  r.get("/wallet", async (req, res) => { res.json(await c.account.wallet.wallet(uid(req))); });
  r.post("/payment-methods", async (req, res) => { res.status(201).json(await c.account.wallet.addMethod(uid(req), parse(PaymentMethodInput, req.body))); });
  r.delete("/payment-methods/:id", async (req, res) => { await c.account.wallet.removeMethod(uid(req), param(req, "id")); res.status(204).end(); });
  r.post("/payment-methods/:id/default", async (req, res) => { await c.account.wallet.setDefault(uid(req), param(req, "id")); res.status(204).end(); });
  r.get("/promos", async (req, res) => { res.json(await c.account.wallet.promosFor(uid(req))); });
  // Favorite pros
  r.get("/favorites", async (req, res) => { res.json(await c.account.favorites.list(uid(req))); });
  r.get("/favorites/ids", async (req, res) => { res.json(await c.account.favorites.ids(uid(req))); });
  r.put("/favorites/:proId", async (req, res) => { await c.account.favorites.add(uid(req), param(req, "proId")); res.status(204).end(); });
  r.delete("/favorites/:proId", async (req, res) => { await c.account.favorites.remove(uid(req), param(req, "proId")); res.status(204).end(); });
  // H7 / P7m · emergency contacts
  r.get("/emergency-contacts", async (req, res) => { res.json(await c.account.safety.list(uid(req))); });
  r.post("/emergency-contacts", async (req, res) => { res.status(201).json(await c.account.safety.add(uid(req), parse(EmergencyContactInput, req.body))); });
  r.delete("/emergency-contacts/:id", async (req, res) => { await c.account.safety.remove(uid(req), param(req, "id")); res.status(204).end(); });
  // I14b · trusted devices
  r.get("/devices", async (req, res) => { res.json(await c.account.devices.list(uid(req), sessionOf(req))); });
  r.post("/devices", async (req, res) => { res.json(await c.account.devices.register(uid(req), sessionOf(req), parse(DeviceInput, req.body))); });
  r.post("/devices/sign-out-others", async (req, res) => { await c.account.devices.signOutOthers(uid(req), sessionOf(req)); res.status(204).end(); });
  r.post("/devices/:id/sign-out", async (req, res) => { await c.account.devices.signOut(uid(req), sessionOf(req), param(req, "id")); res.status(204).end(); });
  // I2 · Inbox and I6 · support chat
  r.get("/inbox", async (req, res) => { res.json(await c.account.inbox.conversations(uid(req), parse(z.object({ as: z.enum(["customer", "pro"]).default("customer") }), req.query).as)); });
  r.get("/support", async (req, res) => { const t = await c.account.inbox.supportThread(uid(req)); await c.account.inbox.markRead(uid(req), "support"); res.json(t); });
  r.post("/support", async (req, res) => { res.status(201).json(await c.account.inbox.sendToSupport(uid(req), parse(MessageInput, req.body).body)); });

  r.get("/credits", async (req, res) => {
    const credits = await c.repos.promos.listActiveCredits(uid(req), new Date());
    res.json({ totalCents: credits.reduce((s, x) => s + x.amountCents - x.consumedCents, 0), credits });
  });
  return r;
}
