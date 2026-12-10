import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** AES-256-GCM field encryption for sensitive values at rest (payout account numbers). */
export class FieldCipher {
  private readonly key: Buffer | null;
  constructor(base64Key: string) {
    this.key = base64Key ? Buffer.from(base64Key, "base64") : null;
    if (this.key && this.key.length !== 32)
      throw new Error("DATA_ENCRYPTION_KEY must decode to 32 bytes");
  }
  encrypt(plain: string): string {
    if (!this.key) return `plain:${plain}`;
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", this.key, iv);
    const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
    return `v1:${iv.toString("base64")}:${c.getAuthTag().toString("base64")}:${enc.toString("base64")}`;
  }
  decrypt(value: string): string {
    if (value.startsWith("plain:")) return value.slice(6);
    if (!this.key)
      throw new Error("Cannot decrypt without DATA_ENCRYPTION_KEY");
    const [, iv, tag, data] = value.split(":");
    const d = createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(iv!, "base64"),
    );
    d.setAuthTag(Buffer.from(tag!, "base64"));
    return Buffer.concat([
      d.update(Buffer.from(data!, "base64")),
      d.final(),
    ]).toString("utf8");
  }
}
