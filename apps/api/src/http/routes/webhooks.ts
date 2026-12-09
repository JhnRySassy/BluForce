import express, { Router } from "express";
import type { Container } from "../../container";

/** Gateway webhooks need the raw body for signature checks, so they are mounted before express.json(). */
export function webhookRoutes(c: Container): Router {
  const r = Router();
  r.post("/paymongo", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
    await c.payments.handleWebhook("paymongo", req.body as Buffer, req.headers);
    res.status(200).json({ received: true });
  });
  return r;
}
