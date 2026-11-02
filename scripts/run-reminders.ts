/**
 * Triggers the deadline reminder job by hand.
 *
 * In normal operation Vercel Cron calls this endpoint once a day; there is no
 * button in the UI. This is how you exercise it on demand, against local or
 * production.
 *
 *   npm run reminders:run                 # against localhost:3000
 *   npm run reminders:run -- --prod       # against APP_ORIGIN
 */
import "dotenv/config";

async function main() {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("CRON_SECRET is not set; the endpoint would reject this.");
    process.exit(1);
  }

  const origin = process.argv.includes("--prod")
    ? (process.env.APP_ORIGIN ?? "").replace(/\/$/, "")
    : "http://localhost:3000";

  if (!origin) {
    console.error("APP_ORIGIN is not set, so --prod has nowhere to call.");
    process.exit(1);
  }

  const url = `${origin}/api/cron/deadline-reminders`;
  console.log(`calling ${url}\n`);

  const response = await fetch(url, {
    headers: {Authorization: `Bearer ${secret}`},
  });

  const body = await response.json();

  if (!response.ok) {
    console.error(`HTTP ${response.status}`, body);
    process.exit(1);
  }

  console.log(`window           ${body.window?.from} .. ${body.window?.to}`);
  console.log(`mailer           configured=${body.mailerConfigured} testSender=${body.usingTestSender}`);
  console.log(
    `outcome          checked=${body.checked} sent=${body.sent} skipped=${body.skipped} failed=${body.failed} wouldSend=${body.wouldSend} deferred=${body.deferred}`,
  );

  for (const detail of body.details ?? []) {
    console.log(`  ${String(detail.days).padStart(3)}d  ${detail.outcome}`);
  }

  if (body.usingTestSender) {
    console.log(
      "\nNote: REMINDER_FROM is Resend's test domain, which only delivers to\n" +
        "the address on your own Resend account. Verify a domain and change\n" +
        "REMINDER_FROM before anyone else can receive a reminder.",
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
