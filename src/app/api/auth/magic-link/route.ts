import {SENT_AT_PARAM} from "@/lib/auth-links";
import {createServerSupabase, isAuthConfigured} from "@/lib/supabase-server";
import {routing} from "@/i18n/routing";

/** Sends a magic link. No password, so there is no password to leak. */
export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return Response.json(
      {error: "Accounts are not configured.", code: "no_auth"},
      {status: 503},
    );
  }

  let body: {email?: unknown; locale?: unknown; next?: unknown};
  try {
    body = await request.json();
  } catch {
    return Response.json({error: "Body must be JSON."}, {status: 400});
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  // Deliberately loose: real addresses are stranger than most patterns allow,
  // and the link itself is the real check - it only arrives if the mailbox is.
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return Response.json(
      {error: "Enter an email address.", code: "bad_email"},
      {status: 400},
    );
  }

  const locale = routing.locales.includes(
    body.locale as (typeof routing.locales)[number],
  )
    ? (body.locale as string)
    : routing.defaultLocale;

  // Only same-site paths, so the link can't be turned into an open redirect.
  const next =
    typeof body.next === "string" && /^\/[A-Za-z0-9/_-]*$/.test(body.next)
      ? body.next
      : "/letters";

  const origin = new URL(request.url).origin;
  const supabase = await createServerSupabase();

  const {error} = await supabase.auth.signInWithOtp({
    email,
    options: {
      // The send time rides along so the callback can tell an expired link
      // from a broken one and say which. See `src/lib/auth-links.ts`.
      emailRedirectTo: `${origin}/auth/confirm?locale=${locale}&next=${encodeURIComponent(next)}&${SENT_AT_PARAM}=${Date.now()}`,
    },
  });

  if (error) {
    // Supabase's built-in mailer allows only 2 emails per hour, and sends
    // solely to members of the Supabase organisation. Both show up here, and
    // both mean "configure custom SMTP" rather than "try again shortly" - so
    // the email case gets its own code and its own honest message.
    const emailLimited = /email rate limit/i.test(error.message);
    const rateLimited = emailLimited || /rate|limit|seconds/i.test(error.message);

    if (rateLimited) {
      console.warn(
        `[auth] magic link not sent: ${error.message}. ` +
          "If this is the built-in Supabase mailer, configure custom SMTP: " +
          "it allows 2 emails per hour and only delivers to organisation members.",
      );
    }

    return Response.json(
      {
        error: error.message,
        code: emailLimited
          ? "email_rate_limited"
          : rateLimited
            ? "rate_limited"
            : "send_failed",
      },
      {status: rateLimited ? 429 : 502},
    );
  }

  // Always the same answer whether or not the address has an account, so this
  // can't be used to find out who is registered.
  return Response.json({sent: true});
}
