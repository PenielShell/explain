import {createAdminClient} from "@/lib/supabase-admin";
import {
  isMailerConfigured,
  isUsingTestSender,
  renderReminder,
  sendEmail,
} from "@/lib/mailer";

/** Reminders go out this many days before a deadline. */
const LEAD_DAYS = [7, 2];

export const maxDuration = 60;

function isoDateIn(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Daily job: email anyone whose deadline is 7 or 2 days away.
 *
 * Idempotent by construction. Every send is recorded in `deadline_reminders`
 * with a unique (deadline_id, days_before), and the insert happens *after* a
 * confirmed send - so a crash mid-run re-sends at most the one in flight, and
 * a double-triggered cron sends nothing twice.
 */
export async function GET(request: Request) {
  // Vercel Cron signs its requests with CRON_SECRET. Without this the endpoint
  // would let anyone trigger a mailout.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json(
      {error: "CRON_SECRET is not set.", code: "not_configured"},
      {status: 503},
    );
  }

  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({error: "Unauthorized."}, {status: 401});
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    return Response.json(
      {error: (error as Error).message, code: "no_service_role"},
      {status: 503},
    );
  }

  const targets = LEAD_DAYS.map((days) => ({days, date: isoDateIn(days)}));
  const origin = process.env.APP_ORIGIN ?? new URL(request.url).origin;

  const report = {
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    wouldSend: 0,
    mailerConfigured: isMailerConfigured(),
    // Surfaced because a test sender silently reaches nobody but the account
    // owner, which is indistinguishable from working until someone misses a
    // deadline.
    usingTestSender: isUsingTestSender(),
    details: [] as Array<{deadline: string; days: number; outcome: string}>,
  };

  for (const {days, date} of targets) {
    const {data: deadlines, error} = await admin
      .from("deadlines")
      .select(
        "id, title, description, due_on, letter_id, user_id, letters(sender, reference_code), users(email, preferred_locale)",
      )
      .eq("due_on", date)
      .eq("status", "open");

    if (error) {
      report.failed++;
      report.details.push({deadline: "-", days, outcome: `query failed: ${error.message}`});
      continue;
    }

    for (const deadline of deadlines ?? []) {
      report.checked++;

      // Already sent for this lead time? The unique constraint would reject
      // the insert anyway; checking first avoids sending the email twice.
      const {data: existing} = await admin
        .from("deadline_reminders")
        .select("id")
        .eq("deadline_id", deadline.id)
        .eq("days_before", days)
        .maybeSingle();

      if (existing) {
        report.skipped++;
        continue;
      }

      const user = deadline.users as unknown as {
        email: string | null;
        preferred_locale: string | null;
      } | null;
      const letter = deadline.letters as unknown as {
        sender: string | null;
        reference_code: string | null;
      } | null;

      if (!user?.email) {
        report.skipped++;
        report.details.push({deadline: deadline.id, days, outcome: "no email on file"});
        continue;
      }

      const locale = user.preferred_locale ?? "en";
      const {subject, text} = renderReminder(locale, {
        days,
        dueOn: deadline.due_on,
        sender: letter?.sender ?? null,
        reference: letter?.reference_code ?? null,
        what: deadline.description ?? deadline.title,
        url: `${origin}/${locale}/letters/${deadline.letter_id}`,
      });

      const result = await sendEmail({to: user.email, subject, text});

      if (!result.sent && result.reason === "not_configured") {
        // Deliberately does NOT record a reminder: the moment a mailer is
        // configured, these should go out rather than being considered done.
        report.wouldSend++;
        report.details.push({deadline: deadline.id, days, outcome: "no mailer configured"});
        continue;
      }

      if (!result.sent) {
        report.failed++;
        report.details.push({
          deadline: deadline.id,
          days,
          outcome: `send failed: ${result.detail ?? "unknown"}`,
        });
        continue;
      }

      const {error: recordError} = await admin
        .from("deadline_reminders")
        .insert({deadline_id: deadline.id, days_before: days});

      report.sent++;
      report.details.push({
        deadline: deadline.id,
        days,
        outcome: recordError
          ? `sent but not recorded: ${recordError.message}`
          : "sent",
      });
    }
  }

  return Response.json(report);
}
