import { existsSync } from "node:fs";
import { z } from "zod";

const bool = z.enum(["true", "false"]).transform((v) => v === "true");

const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().default(4000),
    CORS_ORIGINS: z.string().default("http://localhost:5173"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace"])
      .default("info"),
    RUN_JOBS: bool.default(true),
    SUPABASE_URL: z.url().transform((u) => u.replace(/\/+$/, "")),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
    SUPABASE_JWT_SECRET: z.string().optional().default(""),
    ADMIN_REQUIRE_MFA: bool.default(true),
    PAYMENTS_PROVIDER: z.enum(["paymongo", "mock"]).default("mock"),
    PAYMONGO_SECRET_KEY: z.string().optional().default(""),
    PAYMONGO_WEBHOOK_SECRET: z.string().optional().default(""),
    PAYMENT_SUCCESS_URL: z.string().default("bluforce://payment/success"),
    /** H6 / P4e calls: "hotline" routes both sides through the BLUFORCE support line (numbers stay private); "direct" dials the other party (testing only). */
    CALL_MODE: z.enum(["hotline", "direct"]).default("hotline"),
    SUPPORT_PHONE: z.string().default("+63280000000"),
    PAYMENT_CANCEL_URL: z.string().default("bluforce://payment/cancel"),
    EXPO_ACCESS_TOKEN: z.string().optional().default(""),
    SEMAPHORE_API_KEY: z.string().optional().default(""),
    SEMAPHORE_SENDER_NAME: z.string().default("BLUFORCE"),
    RESEND_API_KEY: z.string().optional().default(""),
    EMAIL_FROM: z.string().default("BLUFORCE <no-reply@bluforce.ph>"),
    DATA_ENCRYPTION_KEY: z.string().optional().default(""),
  })
  .superRefine((env, ctx) => {
    const keyKind = supabaseKeyKind(env.SUPABASE_SERVICE_ROLE_KEY);
    if (keyKind === "public") {
      ctx.addIssue({
        code: "custom",
        path: ["SUPABASE_SERVICE_ROLE_KEY"],
        message:
          "This is the public anon/publishable key. Use the SECRET key instead (Supabase → Project Settings → API Keys → secret / service_role).",
      });
    }
    if (
      env.PAYMENTS_PROVIDER === "paymongo" &&
      (!env.PAYMONGO_SECRET_KEY || !env.PAYMONGO_WEBHOOK_SECRET)
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "PAYMONGO_SECRET_KEY and PAYMONGO_WEBHOOK_SECRET are required when PAYMENTS_PROVIDER=paymongo",
      });
    }
    if (env.NODE_ENV === "production") {
      if (env.PAYMENTS_PROVIDER === "mock")
        ctx.addIssue({
          code: "custom",
          message: "PAYMENTS_PROVIDER=mock is not allowed in production",
        });
      if (!env.DATA_ENCRYPTION_KEY)
        ctx.addIssue({
          code: "custom",
          message: "DATA_ENCRYPTION_KEY is required in production",
        });
      if (!env.ADMIN_REQUIRE_MFA)
        ctx.addIssue({
          code: "custom",
          message: "ADMIN_REQUIRE_MFA must be true in production",
        });
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Local development: read apps/api/.env. Real environment variables always win (loadEnvFile never overrides).
  if (source === process.env && existsSync(".env")) process.loadEnvFile(".env");
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => ` - ${i.path.join(".") || "env"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

/** Tells the secret (service role) key apart from the public anon/publishable key, for both key formats. */
export function supabaseKeyKind(key: string): "secret" | "public" | "unknown" {
  if (key.startsWith("sb_secret_")) return "secret";
  if (key.startsWith("sb_publishable_")) return "public";
  const part = key.split(".")[1];
  if (!part) return "unknown";
  try {
    const role = JSON.parse(
      Buffer.from(part, "base64url").toString("utf8"),
    ).role;
    return role === "service_role"
      ? "secret"
      : role === "anon"
        ? "public"
        : "unknown";
  } catch {
    return "unknown";
  }
}
