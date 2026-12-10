import type { IconName } from "@/design/Icon";

export interface HelpArticle { q: string; body: string[] }
export interface HelpTopic { key: string; name: string; icon: IconName; d?: string; articles: HelpArticle[] }

/** I6 / I6a / I6b · Help center content (customer). Kept in the app so it works offline. */
export const HELP_TOPICS: HelpTopic[] = [
  { key: "bookings", name: "Bookings", icon: "calendar", d: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", articles: [
    { q: "How do I reschedule a booking?", body: ["Open the booking in Bookings and tap Reschedule.", "You can change the time freely until your pro accepts. After that, your pro confirms the new time, or we rematch you with another verified pro at no extra cost."] },
    { q: "What if my pro doesn’t show up?", body: ["Message them from the booking first.", "If they’re more than 30 minutes late, tap Report a problem and we’ll rematch you."] },
    { q: "Can I book for someone else?", body: ["Yes. Add their address in Saved addresses and make sure someone 18+ is home to let the pro in and approve any extra parts."] },
    { q: "How does auto-match work?", body: ["We send your request to the nearest top-rated pro who offers the service. If they can’t make it, the next best pro gets it within a minute."] },
  ] },
  { key: "payments", name: "Payments", icon: "wallet", d: "M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H3zM3 7V5a2 2 0 012-2h11v4", articles: [
    { q: "When am I charged?", body: ["You’re charged after the job is done, never when you book.", "When your pro marks the job complete, you’ll see a receipt in the app. Review the items, then confirm and pay with GCash, card or cash.", "If your pro adds extra work, such as a replacement part, you’ll be asked to approve it first. You’re only charged for what you approved."] },
    { q: "Which payment methods can I use?", body: ["GCash, Maya, debit or credit cards, and cash after the service. Add or change methods in Wallet & payment."] },
    { q: "How do promo codes and credits work?", body: ["One promo per booking. Credits are used before your payment method and come from referrals and refunds.", "Promos can’t be combined with cash discounts from pros."] },
    { q: "Why was my payment declined?", body: ["Your wallet or bank may have declined it for low balance or a limit. You weren’t charged and your booking details are saved — try again or choose another method."] },
    { q: "How do I get a refund?", body: ["Open the booking and tap Report a problem. Approved refunds go back to your original payment method; credits land in your wallet right away."] },
  ] },
  { key: "safety", name: "Safety", icon: "shieldPlain", articles: [
    { q: "Are pros really verified?", body: ["Yes. Every pro is checked for ID, NBI clearance and skills before the first job."] },
    { q: "What should I do in an emergency?", body: ["Call 911 first. Then open the Safety center from your booking to share your job status with trusted contacts and report what happened."] },
    { q: "Why do calls go through BLUFORCE?", body: ["So your number and your pro’s stay private. Keep payments and calls inside the app."] },
  ] },
  { key: "account", name: "Account", icon: "user", articles: [
    { q: "How do I change my mobile number?", body: ["Go to Me › Edit profile and tap Change next to your number. We’ll text a code to the new number."] },
    { q: "How do I delete my account?", body: ["Me › Privacy & security › Delete account. Your data is removed 30 days after you confirm; receipts are kept for tax records."] },
  ] },
  { key: "refunds", name: "Refunds", icon: "tag", articles: [
    { q: "How long do refunds take?", body: ["GCash and Maya refunds usually arrive within 1–3 days. Cards can take 5–10 banking days."] },
    { q: "What does the 30-day Guarantee cover?", body: ["If the same problem comes back within 30 days, we send a pro back at no cost. Report it from the booking."] },
  ] },
  { key: "pros", name: "Pros", icon: "tool", articles: [
    { q: "Can I choose my pro?", body: ["Yes. Tap Choose a pro on any service to compare ratings, jobs done and distance, or let auto-match pick the fastest top-rated pro."] },
    { q: "How do I save a favorite pro?", body: ["Tap the heart on their profile, or after rating a job. You’ll find them in Me › Favorite pros."] },
  ] },
];
export const COMMON = ["How do I reschedule a booking?", "When am I charged?", "What if my pro doesn’t show up?", "Are pros really verified?"];
export function findArticle(q: string) {
  for (const t of HELP_TOPICS) { const a = t.articles.find((x) => x.q === q); if (a) return { topic: t, article: a }; }
  return null;
}
