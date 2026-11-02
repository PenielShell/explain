import {
  LONGEST_LEAD,
  daysUntil,
  isWithinSendWindow,
  isoDateIn,
  leadBucketFor,
} from "@/lib/reminder-window";
import {createAdminClient} from "@/lib/supabase-admin";
import {
  isMailerConfigured,
  isUsingTestSender,
  renderReminder,
  sendEmail,
} from "@/lib/mailer";

export const maxDuration = 60;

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

  const today = isoDateIn(0);
  const horizon = isoDateIn(LONGEST_LEAD);
  const origin = process.env.APP_ORIGIN ?? new URL(request.url).origin;

  const report = {
    checked: 0,
    sent: 0,
    skipped: 0,
    failed: 0,
    wouldSend: 0,
    deferred: 0,
    mailerConfigured: isMailerConfigured(),
    // Surfaced because a test sender silently reaches nobody but the account
    // owner, which is indistinguishable from working until someone misses a
    // deadline.
    usingTestSender: isUsingTestSender(),
    window: {from: today, to: horizon},
    details: [] as Array<{deadline: string; days: number; outcome: string}>,
  };

  // Everything still ahead but inside the longest lead time. Overdue deadlines
  // are left alone: a reminder after the fact is only distressing.
  const {data: deadlines, error} = await admin
    .from("deadlines")
    .select(
      "id, title, description, due_on, letter_id, user_id, letters(sender, reference_code), users(email, preferred_locale)",
    )
    .gte("due_on", today)
    .lte("due_on", horizon)
    .eq("status", "open");

  if (error) {
    return Response.json(
      {...report, failed: 1, error: error.message},
      {status: 500},
    );
  }

  for (const deadline of deadlines ?? []) {
    report.checked++;

    const daysLeft = daysUntil(deadline.due_on, today);
    const lead = leadBucketFor(daysLeft);

    if (lead === null) {
      report.skipped++;
      continue;
    }

    // Already reminded at this lead time? The unique constraint would reject
    // the insert anyway; checking first avoids sending the email twice.
    const {data: existing} = await admin
      .from("deadline_reminders")
      .select("id")
      .eq("deadline_id", deadline.id)
      .eq("days_before", lead)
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
      report.details.push({
        deadline: deadline.id,
        days: daysLeft,
        outcome: "no email on file",
      });
      continue;
    }

    const locale = user.preferred_locale ?? "en";
    // The reader is told how long they actually have, not which bucket fired.
    const {subject, text} = renderReminder(locale, {
      days: daysLeft,
      dueOn: deadline.due_on,
      sender: letter?.sender ?? null,
      reference: letter?.reference_code ?? null,
      what: deadline.description ?? deadline.title,
      url: `${origin}/${locale}/letters/${deadline.letter_id}`,
    });

    // Checked here, after the database reads rather than before them: the
    // reads are the point of running hourly, and skipping them would let the
    // project be paused for inactivity overnight.
    if (!isWithinSendWindow()) {
      report.deferred++;
      report.details.push({
        deadline: deadline.id,
        days: daysLeft,
        outcome: "outside the sending hours; will go out on a later run",
      });
      continue;
    }

    const result = await sendEmail({to: user.email, subject, text});

    if (!result.sent && result.reason === "not_configured") {
      // Deliberately does NOT record a reminder: the moment a mailer is
      // configured, these should go out rather than being considered done.
      report.wouldSend++;
      report.details.push({
        deadline: deadline.id,
        days: daysLeft,
        outcome: "no mailer configured",
      });
      continue;
    }

    if (!result.sent) {
      report.failed++;
      report.details.push({
        deadline: deadline.id,
        days: daysLeft,
        outcome: `send failed: ${result.detail ?? "unknown"}`,
      });
      continue;
    }

    const {error: recordError} = await admin
      .from("deadline_reminders")
      .insert({deadline_id: deadline.id, days_before: lead});

    report.sent++;
    report.details.push({
      deadline: deadline.id,
      days: daysLeft,
      outcome: recordError
        ? `sent but not recorded: ${recordError.message}`
        : `sent (${lead}-day reminder)`,
    });
  }

  return Response.json(report);
}
