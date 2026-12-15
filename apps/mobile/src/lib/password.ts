/** A5b password rules, in the order the design lists them. */
export const PASSWORD_RULES = [
  "At least 8 characters",
  "Uppercase and lowercase letters",
  "A number (0–9)",
  "A special character (! @ # $ …)",
] as const;

export function passwordRules(p: string): boolean[] {
  return [
    p.length >= 8,
    /[A-Z]/.test(p) && /[a-z]/.test(p),
    /\d/.test(p),
    /[^A-Za-z0-9]/.test(p),
  ];
}
