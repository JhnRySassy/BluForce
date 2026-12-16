import express, { Router, type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { pinoHttp } from "pino-http";
import type { Container } from "./container";
import { authenticate, requireAdmin } from "./http/middleware/auth";
import { errorHandler, notFound } from "./http/middleware/errors";
import { meRoutes } from "./http/routes/me";
import { catalogRoutes } from "./http/routes/catalog";
import { bookingRoutes } from "./http/routes/bookings";
import { proRoutes } from "./http/routes/pro";
import { adminRoutes } from "./http/routes/admin";
import { webhookRoutes } from "./http/routes/webhooks";

/** A tighter limit for one sensitive route. Counted per signed-in user when `byUser`, otherwise per IP. */
const limit = (perMinute: number, byUser = false) =>
  rateLimit({
    windowMs: 60_000,
    limit: perMinute,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => (byUser && req.auth?.userId) || ipKeyGenerator(req.ip ?? ""),
    message: {
      error: {
        code: "rate_limited",
        message: "Too many requests. Please wait a minute and try again.",
      },
    },
  });

/** Routes that can be abused for spam, fraud or cost get their own, lower limits (on top of the global one). */
function sensitiveLimits(): Router {
  const r = Router();
  r.use("/support", limit(20, true));
  r.use("/referral/apply", limit(10, true));
  r.use("/payment-methods", limit(20, true));
  r.use("/export", limit(3, true));
  r.use("/avatar", limit(10, true));
  return r;
}

export function createApp(c: Container): Express {
  const app = express();
  const origins = c.env.CORS_ORIGINS.split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: origins, credentials: false, maxAge: 600 }));
  app.use(
    pinoHttp({
      logger: c.log,
      autoLogging: { ignore: (req) => req.url === "/health" },
    }),
  );

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "bluforce-api",
      time: new Date().toISOString(),
    });
  });
  app.use("/v1/webhooks", webhookRoutes(c));

  app.use(express.json({ limit: "200kb" }));
  app.use(
    "/v1",
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );

  const auth = authenticate(c.verifier, c.repos.profiles);
  app.use("/v1/catalog/waitlist", limit(10)); // public, no sign-in: keep it from being flooded
  app.use("/v1/catalog", catalogRoutes(c));
  app.use("/v1/me", auth, sensitiveLimits(), meRoutes(c));
  app.use("/v1/bookings", auth, limit(60, true), bookingRoutes(c));
  app.use("/v1/pro", auth, Router().use("/due/pay", limit(10, true)), proRoutes(c));
  app.use(
    "/v1/admin",
    auth,
    requireAdmin(c.repos.profiles, c.env.ADMIN_REQUIRE_MFA),
    adminRoutes(c),
  );

  app.use(notFound);
  app.use(errorHandler(c.log));
  return app;
}
