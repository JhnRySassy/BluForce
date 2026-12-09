/**
 * Keeps job chat on-platform: hides phone numbers, emails and links before a message is stored.
 * Off-app contact is how disputes become unprotected — and how pros get bypassed.
 */
export class ChatRedactor {
  static readonly MASK = "[hidden by BLUFORCE]";
  private readonly patterns: RegExp[] = [
    /(?:\+?63|0)[\s-]?9\d{2}[\s-]?\d{3}[\s-]?\d{4}/g, // PH mobile numbers
    /\b\d[\d\s-]{8,}\d\b/g,                          // other long digit runs (landlines, account numbers)
    /[\w.+-]+@[\w-]+\.[\w.]+/g,                      // emails
    /\b(?:https?:\/\/|www\.)\S+/gi,                  // links
    /\b(?:fb|facebook|messenger|viber|telegram|whatsapp)(?:\.com)?\/\S+/gi,
  ];
  redact(text: string): { text: string; redacted: boolean } {
    let out = text;
    for (const p of this.patterns) out = out.replace(p, ChatRedactor.MASK);
    return { text: out, redacted: out !== text };
  }
}
