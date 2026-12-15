/** "+639171234567" → "+63 917 ••• 4567" (the full number is never shown on screen). */
export function maskPhone(p: string) {
  const m = p.replace(/\s/g, "").match(/^\+63(\d{3})\d{3}(\d{4})$/);
  return m ? `+63 ${m[1]} ••• ${m[2]}` : p.replace(/\d(?=\d{4})/g, "•");
}

/** "juan.dc@gmail.com" → "ju•••@gmail.com". */
export function maskEmail(e: string) {
  const [name = "", domain = ""] = e.split("@");
  return `${name.slice(0, 2)}•••@${domain}`;
}
