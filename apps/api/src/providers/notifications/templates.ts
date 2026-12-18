import { formatPHP } from "@bluforce/shared";
import type { ChannelName } from "./channels";

type Vars = Record<string, string | number | null | undefined>;
export interface Rendered {
  title: string;
  body: string;
  screen: string;
  channels: ChannelName[];
}

/** Every message the platform sends, with the app screen it opens (matches W11 · Notifications). */
export const TEMPLATES = {
  pro_application_submitted: (v: Vars) => ({
    title: "Application received",
    body: "We’re reviewing your documents. This takes 1–2 business days.",
    screen: "pro/verify",
    channels: ["push"],
  }),
  pro_approved: () => ({
    title: "You’re verified",
    body: "Welcome to BLUFORCE Pro. Set your hours and go online to get job requests.",
    screen: "pro/approved",
    channels: ["push", "sms"],
  }),
  pro_action_needed: (v: Vars) => ({
    title: "Action needed on your application",
    body: String(v.note ?? "Please check your documents."),
    screen: "pro/verify",
    channels: ["push", "sms"],
  }),
  job_request: (v: Vars) => ({
    title: "New job request",
    body: `${v.service} · ${v.distance ?? "nearby"} · ${formatPHP(Number(v.earnings))} earnings`,
    screen: "pro/request",
    channels: ["push"],
  }),
  booking_confirmed: (v: Vars) => ({
    title: "Booking confirmed",
    body: `${v.proName} accepted your ${v.service} request.`,
    screen: "booking",
    channels: ["push"],
  }),
  booking_no_pro: (v: Vars) => ({
    title: "No pro available",
    body: `We couldn’t find a pro for ${v.service}. Your payment was refunded.`,
    screen: "booking",
    channels: ["push", "email"],
  }),
  pro_en_route: (v: Vars) => ({
    title: "Your pro is on the way",
    body: `${v.proName} is heading to you.`,
    screen: "booking",
    channels: ["push"],
  }),
  pro_arrived: (v: Vars) => ({
    title: "Your pro has arrived",
    body: `Share your start code ${v.startCode} with ${v.proName}.`,
    screen: "booking",
    channels: ["push", "sms"],
  }),
  extra_work_requested: (v: Vars) => ({
    title: "Approve extra work?",
    body: `${v.description} · ${formatPHP(Number(v.amount))}`,
    screen: "booking",
    channels: ["push"],
  }),
  extra_work_decided: (v: Vars) => ({
    title: v.approved ? "Extra work approved" : "Extra work declined",
    body: String(v.description ?? ""),
    screen: "pro/job",
    channels: ["push"],
  }),
  job_done_confirm: (v: Vars) => ({
    title: "Job done — please confirm",
    body: `${v.proName} marked your ${v.service} as done.`,
    screen: "booking",
    channels: ["push"],
  }),
  booking_cancelled: (v: Vars) => ({
    title: "Booking cancelled",
    body: `${v.code} was cancelled.${Number(v.refund) > 0 ? ` ${formatPHP(Number(v.refund))} will be refunded.` : ""}`,
    screen: "booking",
    channels: ["push", "email"],
  }),
  job_removed: (v: Vars) => ({
    title: "Job removed",
    body: `${v.code} is no longer assigned to you.`,
    screen: "pro/jobs",
    channels: ["push"],
  }),
  reschedule_requested: (v: Vars) => ({
    title: "Time change request",
    body: `The customer asked to move ${v.code} to ${v.when}.`,
    screen: "pro/reschedule",
    channels: ["push"],
  }),
  reschedule_decided: (v: Vars) => ({
    title: v.accepted ? "New time confirmed" : "Time change declined",
    body: String(v.code ?? ""),
    screen: "booking",
    channels: ["push"],
  }),
  reschedule_withdrawn: (v: Vars) => ({
    title: "Time change withdrawn",
    body: `The customer kept the original time for ${v.code}.`,
    screen: "pro/job",
    channels: ["push"],
  }),
  extra_work_withdrawn: (v: Vars) => ({
    title: "Extra work request withdrawn",
    body: String(v.description ?? "Your pro withdrew the request."),
    screen: "booking",
    channels: ["push"],
  }),
  new_message: (v: Vars) => ({
    title: String(v.senderName ?? "New message"),
    body: String(v.body ?? "").slice(0, 120),
    screen: "chat",
    channels: ["push"],
  }),
  refund_issued: (v: Vars) => ({
    title: "Refund issued",
    body: `${formatPHP(Number(v.amount))} for ${v.code} is on its way back to you.`,
    screen: "receipt",
    channels: ["push", "email"],
  }),
  payout_sent: (v: Vars) => ({
    title: "Cash out sent",
    body: `${formatPHP(Number(v.amount))} is on its way to your ${v.method}.`,
    screen: "pro/payouts",
    channels: ["push"],
  }),
  payout_on_hold: () => ({
    title: "Cash out on hold",
    body: "One of your jobs has an open case. We’ll release your cash out once it’s resolved.",
    screen: "pro/payouts",
    channels: ["push"],
  }),
  cash_due_paused: (v: Vars) => ({
    title: "Cash jobs paused",
    body: `You owe BLUFORCE ${formatPHP(Number(v.amount))} from cash jobs. You'll get online jobs only until it's paid. Pay it now in Earnings, or it comes out of your next online earnings.`,
    screen: "pro/earnings",
    channels: ["push", "sms"],
  }),
  cash_due_paid: (v: Vars) => ({
    title: "Cash due paid",
    body: `We received your ${formatPHP(Number(v.amount))} payment. Thanks!`,
    screen: "pro/earnings",
    channels: ["push"],
  }),
  dispute_update: (v: Vars) => ({
    title: "Update on your case",
    body: String(v.note ?? "Your case was resolved."),
    screen: "inbox",
    channels: ["push", "email"],
  }),
  pro_warning: (v: Vars) => ({
    title: "A note from BLUFORCE",
    body: String(v.note ?? "Please review the Pro standards."),
    screen: "pro/standards",
    channels: ["push"],
  }),
  pro_suspended: (v: Vars) => ({
    title: "Your account is paused",
    body: String(v.reason ?? "Contact support to appeal."),
    screen: "pro/home",
    channels: ["push", "sms"],
  }),
  credit_added: (v: Vars) => ({
    title: "You got credits",
    body: `${formatPHP(Number(v.amount))} added to your account.`,
    screen: "promos",
    channels: ["push"],
  }),
  payment_failed: (v: Vars) => ({
    title: "Payment didn’t go through",
    body: String(v.reason ?? "Please try another payment method."),
    screen: "booking",
    channels: ["push"],
  }),
  document_expiring: (v: Vars) => ({
    title: "Document expiring soon",
    body: `Your ${v.document} expires on ${v.date}. Upload a new one to keep getting jobs.`,
    screen: "pro/documents",
    channels: ["push", "sms"],
  }),
  data_export_requested: () => ({
    title: "Your data is on its way",
    body: "We’ll email a copy of your BLUFORCE data within 48 hours.",
    screen: "privacy",
    channels: ["push", "email"],
  }),
  support_reply: (v: Vars) => ({
    title: "BLUFORCE Support",
    body: String(v.body ?? "You have a new reply.").slice(0, 120),
    screen: "support",
    channels: ["push"],
  }),
  admin_message: (v: Vars) => ({
    title: "Message from BLUFORCE",
    body: String(v.body ?? ""),
    screen: "inbox",
    channels: ["push"],
  }),
} satisfies Record<
  string,
  (
    v: Vars,
  ) =>
    | Rendered
    | { title: string; body: string; screen: string; channels: ChannelName[] }
>;

export type TemplateKey = keyof typeof TEMPLATES;
export type TemplateVars = Vars;
