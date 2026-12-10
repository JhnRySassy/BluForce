import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Share } from "react-native";
import type { BookingDTO } from "@bluforce/shared";
import { pesoWhole, shortName } from "./format";

export interface ReceiptLine { label: string; cents: number; promo?: boolean }

/** I19 · Receipt: the same lines on screen, in the PDF and in the shared text. */
export class ReceiptDocument {
  constructor(private readonly b: BookingDTO, private readonly billedTo: string | null) {}

  static methodLabel(m: string) { return ({ gcash: "GCash", paymaya: "Maya", card: "Card", cash: "Cash" } as Record<string, string>)[m] ?? m; }

  get lines(): ReceiptLine[] {
    const approved = this.b.extraWork.filter((e) => e.status === "approved");
    const extra = approved.reduce((s, e) => s + e.amountCents, 0);
    const p = this.b.price;
    return [
      { label: `${this.b.service.name}${this.b.quantity > 1 ? ` × ${this.b.quantity}` : ""}`, cents: p.jobPriceCents - extra },
      ...approved.map((e) => ({ label: e.description, cents: e.amountCents })),
      { label: "Service fee", cents: p.serviceFeeCents },
      ...(p.discountCents ? [{ label: "Promo", cents: -p.discountCents, promo: true }] : []),
      ...(p.creditsAppliedCents ? [{ label: "Credits", cents: -p.creditsAppliedCents, promo: true }] : []),
    ];
  }
  get total() { return this.b.price.totalCents; }
  get number() { return `R-${this.b.code.replace(/^BF-/, "")}`; }

  private html() {
    const rows = this.lines.map((l) => `<tr><td>${l.label}</td><td style="text-align:right;${l.promo ? "color:#0E7A39" : ""}">${l.cents < 0 ? "−" : ""}${pesoWhole(Math.abs(l.cents))}</td></tr>`).join("");
    return `<!doctype html><html><body style="font-family:-apple-system,Roboto,sans-serif;color:#0A1128;padding:32px">
      <h1 style="margin:0">BLU<span style="color:#1A2E94">FORCE</span></h1><p style="color:#586074">Receipt #${this.number} · ${new Date(this.b.createdAt).toLocaleDateString("en-PH")}</p>
      <p><b>Billed to</b><br>${this.billedTo ?? "Customer"}<br>${this.b.address.line1}, ${this.b.address.city}</p>
      <p><b>Service by</b><br>${shortName(this.b.pro?.fullName) || "BLUFORCE Pro"} · Verified pro</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
      <tr><td style="padding-top:12px;border-top:1px solid #EEF0E8"><b>Total paid</b></td><td style="text-align:right;padding-top:12px;border-top:1px solid #EEF0E8"><b>${pesoWhole(this.total)}</b></td></tr>
      <tr><td>Method</td><td style="text-align:right">${ReceiptDocument.methodLabel(this.b.paymentMethod)}</td></tr></table>
      <p style="color:#586074;font-size:12px">Prices include applicable taxes. Keep this receipt for your records.</p></body></html>`;
  }
  async downloadPdf() {
    const { uri } = await Print.printToFileAsync({ html: this.html() });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `Receipt ${this.number}` });
  }
  async shareText() {
    const lines = this.lines.map((l) => `${l.label}: ${l.cents < 0 ? "−" : ""}${pesoWhole(Math.abs(l.cents))}`).join("\n");
    await Share.share({ message: `BLUFORCE receipt #${this.number}\n${lines}\nTotal paid: ${pesoWhole(this.total)} (${ReceiptDocument.methodLabel(this.b.paymentMethod)})` });
  }
}
