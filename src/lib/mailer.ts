import {Resend} from "resend";

/**
 * Transactional email for deadline reminders.
 *
 * Supabase's built-in mailer only sends auth emails, so reminders need a
 * provider. Resend is the default. Without `RESEND_API_KEY` nothing is sent
 * and `sendEmail` reports that honestly, so the scheduled job can log what it
 * *would* have sent rather than silently recording reminders as delivered.
 */

export type SendResult =
  | {sent: true; id: string | null}
  | {sent: false; reason: "not_configured" | "failed"; detail?: string};

export function isMailerConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM);
}

/**
 * True while the sender is Resend's shared test domain.
 *
 * `onboarding@resend.dev` only delivers to the address on your own Resend
 * account; every other recipient is rejected. That looks identical to "no
 * reminders are due" from the outside, so the scheduled job reports it rather
 * than leaving it to be discovered when a reader misses a deadline.
 */
export function isUsingTestSender(): boolean {
  // REMINDER_FROM may be a bare address or the `Name <addr>` form, so match
  // the address itself. Checking the whole string would miss
  // `Explain <onboarding@resend.dev>` and silence the warning.
  const from = (process.env.REMINDER_FROM ?? "").trim();
  const address = from.match(/<([^>]+)>/)?.[1] ?? from;
  return address.trim().toLowerCase().endsWith("@resend.dev");
}

export async function sendEmail({
  to,
  subject,
  text,
}: {
  to: string;
  subject: string;
  text: string;
}): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.REMINDER_FROM;

  if (!key || !from) return {sent: false, reason: "not_configured"};

  try {
    const resend = new Resend(key);
    const {data, error} = await resend.emails.send({from, to, subject, text});

    if (error) {
      return {sent: false, reason: "failed", detail: error.message};
    }

    return {sent: true, id: data?.id ?? null};
  } catch (error) {
    return {sent: false, reason: "failed", detail: (error as Error).message};
  }
}

type ReminderCopy = {subject: string; body: (args: ReminderArgs) => string};

export type ReminderArgs = {
  days: number;
  dueOn: string;
  sender: string | null;
  reference: string | null;
  what: string | null;
  url: string;
};

/**
 * Plain-text templates, kept here rather than in the UI catalogues: these are
 * server-rendered for one recipient and never reach the browser.
 */
const COPY: Record<"en" | "de", ReminderCopy> = {
  en: {
    subject: "Reminder: a deadline in {days} days",
    body: ({days, dueOn, sender, reference, what, url}) =>
      [
        `You have a deadline in ${days} days, on ${dueOn}.`,
        sender ? `From: ${sender}` : null,
        reference ? `Reference: ${reference}` : null,
        what ? `What is needed: ${what}` : null,
        "",
        `Your letter: ${url}`,
        "",
        "This is an automated reminder based on a date read from your letter.",
        "Check the letter itself if anything looks wrong.",
      ]
        .filter((line) => line !== null)
        .join("\n"),
  },
  de: {
    subject: "Erinnerung: eine Frist in {days} Tagen",
    body: ({days, dueOn, sender, reference, what, url}) =>
      [
        `Sie haben in ${days} Tagen eine Frist, am ${dueOn}.`,
        sender ? `Von: ${sender}` : null,
        reference ? `Aktenzeichen: ${reference}` : null,
        what ? `Was zu tun ist: ${what}` : null,
        "",
        `Ihr Brief: ${url}`,
        "",
        "Dies ist eine automatische Erinnerung auf Basis eines Datums, das wir in Ihrem Brief gelesen haben.",
        "Prüfen Sie im Zweifel den Brief selbst.",
      ]
        .filter((line) => line !== null)
        .join("\n"),
  },
};

export function renderReminder(
  locale: string,
  args: ReminderArgs,
): {subject: string; text: string} {
  const copy = COPY[locale === "de" ? "de" : "en"];
  return {
    subject: copy.subject.replace("{days}", String(args.days)),
    text: copy.body(args),
  };
}
