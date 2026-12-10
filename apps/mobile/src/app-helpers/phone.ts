/** "0917 123 4567", "917…", "+63 917…" → "+639171234567". */
export const toE164 = (v: string) => { const d = v.replace(/\D/g, ""); if (d.startsWith("63")) return `+${d}`; if (d.startsWith("0")) return `+63${d.slice(1)}`; return `+63${d}`; };
