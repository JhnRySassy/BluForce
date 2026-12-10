/** A3b · Terms & Privacy sections. Legal supplies the full text; the bracketed lines mark where it goes. */
export const LEGAL_UPDATED = "[DATE]";
export const TERMS = [
  { n: "Using BLUFORCE", d: "Who can use the app and how accounts work." },
  { n: "Bookings & payments", d: "How bookings, prices, fees and receipts work." },
  { n: "Cancellations", d: "When you can cancel and when fees apply." },
  { n: "Pro conduct", d: "What you can expect from verified pros." },
  { n: "Liability", d: "What BLUFORCE is and isn’t responsible for." },
].map((x) => ({ ...x, body: "[Full section text from Legal]" }));
export const PRIVACY = [
  { n: "What we collect", d: "The details you give us and how the app is used." },
  { n: "How we use it", d: "To match you with pros and keep bookings safe." },
  { n: "What pros see", d: "Only what a job needs, shared after they accept." },
  { n: "Your choices", d: "Control location, offers and your data." },
  { n: "Contact us", d: "How to reach our data protection contact." },
].map((x) => ({ ...x, body: "[Full section text from Legal]" }));
