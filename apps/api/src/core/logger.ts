import { createRequire } from "node:module";
import pino, { type Logger } from "pino";
export type { Logger };

// pino-pretty is a devDependency, so it is missing in the production Docker image
// (npm install --omit=dev). Fall back to plain JSON logs instead of crashing.
function hasPinoPretty(): boolean {
  try {
    createRequire(import.meta.url).resolve("pino-pretty");
    return true;
  } catch {
    return false;
  }
}

export function createLogger(level: string, wantPretty: boolean): Logger {
  const pretty = wantPretty && hasPinoPretty();
  return pino({
    level,
    redact: {
      paths: [
        "req.headers.authorization",
        "*.accountNumber",
        "*.account_number",
        "*.password",
        "*.token",
      ],
      censor: "[redacted]",
    },
    ...(pretty
      ? { transport: { target: "pino-pretty", options: { colorize: true } } }
      : {}),
  });
}
