import { env } from "@/lib/env";

export interface CardInput { number: string; expMonth: number; expYear: number; cvc: string; name: string }
export interface CardToken { providerRef: string; brand: string; last4: string; expMonth: number; expYear: number }

/**
 * Turns card details into a PayMongo payment-method token on the device (public key only), so card numbers
 * never reach the BLUFORCE API (I10 · "Card details are encrypted. We never store your CVV.").
 */
export class PayMongoTokenizer {
  constructor(private readonly publicKey: string | undefined) {}
  get enabled() { return Boolean(this.publicKey); }

  static brandOf(number: string): string {
    const n = number.replace(/\D/g, "");
    if (/^4/.test(n)) return "Visa";
    if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
    if (/^3[47]/.test(n)) return "Amex";
    if (/^35/.test(n)) return "JCB";
    return "Card";
  }
  /** Luhn check so typos are caught before any network call. */
  static valid(number: string): boolean {
    const d = number.replace(/\D/g, "");
    if (d.length < 13 || d.length > 19) return false;
    let sum = 0, alt = false;
    for (let i = d.length - 1; i >= 0; i--) { let x = Number(d[i]); if (alt) { x *= 2; if (x > 9) x -= 9; } sum += x; alt = !alt; }
    return sum % 10 === 0;
  }

  async tokenize(card: CardInput): Promise<CardToken> {
    const number = card.number.replace(/\D/g, "");
    if (!PayMongoTokenizer.valid(number)) throw new Error("Check the card number.");
    if (!this.publicKey) throw new Error("Card payments aren’t set up yet. Use GCash for now.");
    const res = await fetch("https://api.paymongo.com/v1/payment_methods", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Basic ${btoa(`${this.publicKey}:`)}` },
      body: JSON.stringify({ data: { attributes: { type: "card", details: { card_number: number, exp_month: card.expMonth, exp_year: card.expYear, cvc: card.cvc }, billing: { name: card.name } } } }),
    });
    const json = (await res.json()) as { data?: { id: string }; errors?: { detail: string }[] };
    if (!res.ok || !json.data) throw new Error(json.errors?.[0]?.detail ?? "Your card couldn’t be added.");
    return { providerRef: json.data.id, brand: PayMongoTokenizer.brandOf(number), last4: number.slice(-4), expMonth: card.expMonth, expYear: card.expYear };
  }
}
export const cardTokenizer = new PayMongoTokenizer(env.paymongoPublicKey);
