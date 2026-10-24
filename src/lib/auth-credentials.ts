import {looksLikeEmail} from "@/lib/password";
import {routing} from "@/i18n/routing";

/**
 * Reads and checks the body the password routes share.
 *
 * Both sign-up and sign-in take the same four fields and reject the same
 * things, and the two must not drift: a rule enforced on one route and not the
 * other is the sort of gap nobody notices until it matters.
 */
export type Credentials = {
  email: string;
  password: string;
  locale: string;
  next: string;
};

export type CredentialsError = {error: string; code: string; status: number};

export async function readCredentials(
  request: Request,
): Promise<{ok: true; value: Credentials} | {ok: false; problem: CredentialsError}> {
  let body: {
    email?: unknown;
    password?: unknown;
    locale?: unknown;
    next?: unknown;
  };

  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      problem: {error: "Body must be JSON.", code: "bad_body", status: 400},
    };
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!looksLikeEmail(email)) {
    return {
      ok: false,
      problem: {
        error: "Enter an email address.",
        code: "bad_email",
        status: 400,
      },
    };
  }

  // Not trimmed: a password's leading or trailing space is part of it, and
  // silently removing it would lock out whoever chose it.
  const password = typeof body.password === "string" ? body.password : "";
  if (password === "") {
    return {
      ok: false,
      problem: {
        error: "Enter a password.",
        code: "bad_password",
        status: 400,
      },
    };
  }

  const locale = routing.locales.includes(
    body.locale as (typeof routing.locales)[number],
  )
    ? (body.locale as string)
    : routing.defaultLocale;

  // Only same-site paths, so this cannot be turned into an open redirect.
  const next =
    typeof body.next === "string" && /^\/[A-Za-z0-9/_-]*$/.test(body.next)
      ? body.next
      : "/letters";

  return {ok: true, value: {email, password, locale, next}};
}
