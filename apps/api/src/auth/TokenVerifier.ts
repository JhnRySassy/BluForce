import {
  createRemoteJWKSet,
  decodeProtectedHeader,
  jwtVerify,
  type JWTPayload,
} from "jose";
import { UnauthorizedError } from "../core/errors";

export interface AuthContext {
  userId: string;
  email: string | null;
  phone: string | null;
  /** Authenticator assurance level: aal2 means the user passed MFA in this session. */
  aal: "aal1" | "aal2";
  emailVerified: boolean;
  phoneVerified: boolean;
  /** Supabase auth session id (one per signed-in device), used by Trusted devices (I14b). */
  sessionId?: string | null;
}

/** Verifies Supabase access tokens. Two strategies share one contract (polymorphism). */
export abstract class TokenVerifier {
  abstract verify(token: string): Promise<AuthContext>;

  protected toContext(p: JWTPayload & Record<string, any>): AuthContext {
    if (!p.sub || p.role !== "authenticated")
      throw new UnauthorizedError("Not a user session.");
    const meta = (p.user_metadata ?? {}) as Record<string, unknown>;
    return {
      userId: p.sub,
      email: (p.email as string) || null,
      phone: (p.phone as string) || null,
      aal: p.aal === "aal2" ? "aal2" : "aal1",
      emailVerified: Boolean(
        meta.email_verified ?? p.email_confirmed_at ?? false,
      ),
      phoneVerified: Boolean(meta.phone_verified ?? false),
      sessionId: typeof p.session_id === "string" ? p.session_id : null,
    };
  }
}

/**
 * Picks the right strategy per token from its header: HS256 → shared secret, anything else
 * (ES256/RS256 signing keys) → the project's published JWKS. Projects migrating between key
 * types keep working, and a leftover SUPABASE_JWT_SECRET can no longer break sign-in.
 */
export class AutoTokenVerifier extends TokenVerifier {
  constructor(
    private readonly jwks: TokenVerifier,
    private readonly secret: TokenVerifier | null,
  ) {
    super();
  }
  async verify(token: string): Promise<AuthContext> {
    let alg: string | undefined;
    try {
      alg = decodeProtectedHeader(token).alg;
    } catch {
      throw new UnauthorizedError("Invalid session token.");
    }
    if (alg === "HS256") {
      if (!this.secret)
        throw new UnauthorizedError(
          "This Supabase project signs sessions with the legacy JWT secret. Set SUPABASE_JWT_SECRET in apps/api/.env (Project Settings → JWT Keys → Legacy JWT secret) and restart the API.",
        );
      return this.secret.verify(token);
    }
    return this.jwks.verify(token);
  }
}

/** Asymmetric signing keys published by the project (recommended). */
export class JwksTokenVerifier extends TokenVerifier {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  constructor(private readonly supabaseUrl: string) {
    super();
    this.jwks = createRemoteJWKSet(
      new URL(`${supabaseUrl}/auth/v1/.well-known/jwks.json`),
    );
  }
  async verify(token: string): Promise<AuthContext> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: `${this.supabaseUrl}/auth/v1`,
      });
      return this.toContext(payload);
    } catch (e) {
      if (e instanceof UnauthorizedError) throw e;
      throw new UnauthorizedError(describeJwtError(e));
    }
  }
}

/** Legacy HS256 shared-secret projects. */
export class SecretTokenVerifier extends TokenVerifier {
  private readonly key: Uint8Array;
  constructor(
    secret: string,
    private readonly supabaseUrl: string,
  ) {
    super();
    this.key = new TextEncoder().encode(secret);
  }
  async verify(token: string): Promise<AuthContext> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        issuer: `${this.supabaseUrl}/auth/v1`,
      });
      return this.toContext(payload);
    } catch (e) {
      if (e instanceof UnauthorizedError) throw e;
      throw new UnauthorizedError(describeJwtError(e));
    }
  }
}

/** Turns jose errors into a message that says what to fix (no token contents are included). */
function describeJwtError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (code === "ERR_JWT_EXPIRED")
    return "Your session has expired. Please sign in again.";
  if (code === "ERR_JWT_CLAIM_VALIDATION_FAILED")
    return "Session was issued by a different Supabase project. Check that SUPABASE_URL in apps/api/.env matches the app’s Supabase URL.";
  if (
    code === "ERR_JWKS_NO_MATCHING_KEY" ||
    code === "ERR_JWS_SIGNATURE_VERIFICATION_FAILED"
  )
    return "The API couldn’t verify your session signature. Check SUPABASE_URL, and set or clear SUPABASE_JWT_SECRET in apps/api/.env to match your project’s JWT keys.";
  if (
    code === "ERR_JWKS_TIMEOUT" ||
    /fetch/i.test(String((e as Error)?.message))
  )
    return "The API couldn’t reach Supabase to verify your session. Check SUPABASE_URL and your internet connection.";
  return `Couldn’t verify your session (${code || (e as Error)?.name || "unknown error"}: ${(e as Error)?.message ?? ""}). Please sign in again.`;
}
