import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PayMongoProvider } from "../src/providers/payments/PayMongoProvider";
import { ReviewModerator } from "../src/services/ReviewService";
import { FieldCipher } from "../src/core/crypto";

describe("PayMongoProvider webhooks", () => {
  const secret = "whsk_test";
  const p = new PayMongoProvider("sk_test", secret);
  const body = Buffer.from(
    JSON.stringify({
      data: {
        attributes: {
          type: "checkout_session.payment.paid",
          data: {
            id: "cs_123",
            attributes: {
              payments: [{ id: "pay_9", attributes: { amount: 239900 } }],
            },
          },
        },
      },
    }),
  );
  const sign = (t: number, b: Buffer) =>
    createHmac("sha256", secret).update(`${t}.${b.toString()}`).digest("hex");

  it("accepts a correctly signed event", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(
      p.parseWebhook(body, {
        "paymongo-signature": `t=${t},te=${sign(t, body)},li=`,
      }),
    ).toEqual({
      type: "payment.paid",
      providerRef: "cs_123",
      providerPaymentId: "pay_9",
      amountCents: 239900,
    });
  });
  it("rejects a tampered event", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(() =>
      p.parseWebhook(Buffer.from(body.toString().replace("239900", "1")), {
        "paymongo-signature": `t=${t},te=${sign(t, body)},li=`,
      }),
    ).toThrow(/signature/);
  });
});

describe("ReviewModerator", () => {
  const m = new ReviewModerator();
  it("flags off-app contact", () =>
    expect(m.check("call me directly 0917 123 4567")).toBe("Off-app contact"));
  it("flags abuse", () =>
    expect(m.check("Scammer!! do not book")).toBe("Abusive words"));
  it("passes normal reviews", () =>
    expect(m.check("On time and very clean work")).toBeNull());
});

describe("FieldCipher", () => {
  it("round-trips with a key", () => {
    const c = new FieldCipher(Buffer.alloc(32, 7).toString("base64"));
    const enc = c.encrypt("09171234567");
    expect(enc).not.toContain("0917");
    expect(c.decrypt(enc)).toBe("09171234567");
  });
});

import { ChatRedactor } from "../src/services/ChatRedactor";
describe("ChatRedactor", () => {
  const r = new ChatRedactor();
  it("hides phone numbers, emails and links", () => {
    const out = r.redact(
      "Text me 0917 123 4567 or +639171234567, mail juan@test.ph, see https://x.co/a",
    );
    expect(out.redacted).toBe(true);
    expect(out.text).not.toMatch(/917|juan@|https/);
  });
  it("leaves normal messages alone", () => {
    expect(r.redact("I'll be there at 3pm, unit 12B")).toEqual({
      text: "I'll be there at 3pm, unit 12B",
      redacted: false,
    });
  });
});

import { SignJWT, generateKeyPair, exportJWK } from "jose";
import {
  AutoTokenVerifier,
  SecretTokenVerifier,
  TokenVerifier,
  type AuthContext,
} from "../src/auth/TokenVerifier";
describe("AutoTokenVerifier", () => {
  const iss = "https://p.supabase.co/auth/v1";
  const secret = "legacy-secret-value-0123456789";
  class FakeJwks extends TokenVerifier {
    called = false;
    async verify(): Promise<AuthContext> {
      this.called = true;
      return {
        userId: "jwks",
        email: null,
        phone: null,
        aal: "aal1",
        emailVerified: true,
        phoneVerified: false,
      };
    }
  }
  it("sends ES256 sessions to JWKS even when a legacy secret is configured", async () => {
    const { privateKey } = await generateKeyPair("ES256");
    void exportJWK;
    const t = await new SignJWT({ role: "authenticated", sub: "u1" })
      .setProtectedHeader({ alg: "ES256" })
      .setIssuer(iss)
      .setExpirationTime("1h")
      .sign(privateKey);
    const jwks = new FakeJwks();
    const ctx = await new AutoTokenVerifier(
      jwks,
      new SecretTokenVerifier(secret, "https://p.supabase.co"),
    ).verify(t);
    expect(jwks.called).toBe(true);
    expect(ctx.userId).toBe("jwks");
  });
  it("verifies HS256 sessions with the secret", async () => {
    const t = await new SignJWT({
      role: "authenticated",
      sub: "u2",
      aal: "aal2",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(iss)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(secret));
    const ctx = await new AutoTokenVerifier(
      new FakeJwks(),
      new SecretTokenVerifier(secret, "https://p.supabase.co"),
    ).verify(t);
    expect(ctx.userId).toBe("u2");
    expect(ctx.aal).toBe("aal2");
  });
  it("explains HS256 sessions when no secret is set", async () => {
    const t = await new SignJWT({ role: "authenticated", sub: "u3" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuer(iss)
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(secret));
    await expect(
      new AutoTokenVerifier(new FakeJwks(), null).verify(t),
    ).rejects.toThrow(/SUPABASE_JWT_SECRET/);
  });
});

import { supabaseKeyKind } from "../src/config/env";
describe("supabaseKeyKind", () => {
  const jwt = (role: string) =>
    `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.y`;
  it("recognises secret vs public keys in both formats", () => {
    expect(supabaseKeyKind("sb_secret_abc")).toBe("secret");
    expect(supabaseKeyKind("sb_publishable_abc")).toBe("public");
    expect(supabaseKeyKind(jwt("service_role"))).toBe("secret");
    expect(supabaseKeyKind(jwt("anon"))).toBe("public");
  });
});
