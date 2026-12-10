import { loadEnv } from "./config/env";
import { createLogger } from "./core/logger";
import { Container } from "./container";
import { createApp } from "./app";

const env = loadEnv();
const log = createLogger(env.LOG_LEVEL, env.NODE_ENV === "development");
const container = new Container(env, log);
const app = createApp(container);

const server = app.listen(env.PORT, () =>
  log.info(
    { port: env.PORT, payments: env.PAYMENTS_PROVIDER },
    "BLUFORCE API listening",
  ),
);
if (env.RUN_JOBS) container.scheduler.start();

const shutdown = (signal: string) => {
  log.info({ signal }, "shutting down");
  container.scheduler.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (err) =>
  log.error({ err }, "unhandled rejection"),
);
