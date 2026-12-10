import pino, { type Logger } from "pino";
export type { Logger };
export function createLogger(level: string, pretty: boolean): Logger {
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
