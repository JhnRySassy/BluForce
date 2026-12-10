import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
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
  app.use("/v1/catalog", catalogRoutes(c));
  app.use("/v1/me", auth, meRoutes(c));
  app.use("/v1/bookings", auth, bookingRoutes(c));
  app.use("/v1/pro", auth, proRoutes(c));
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
