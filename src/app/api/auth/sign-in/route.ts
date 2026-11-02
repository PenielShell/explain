import {readCredentials} from "@/lib/auth-credentials";
import {createServerSupabase, isAuthConfigured} from "@/lib/supabase-server";

/**
 * Signs in with an email address and a password.
 *
 * The session cookies are set by `createServerSupabase`, which can write them
 * here because a route handler may set cookies - a Server Component may not.
 */
export async function POST(request: Request) {
  if (!isAuthConfigured()) {
    return Response.json(
      {error: "Accounts are not configured.", code: "no_auth"},
      {status: 503},
    );
  }

  const read = await readCredentials(request);
  if (!read.ok) {
    const {error, code, status} = read.problem;
    return Response.json({error, code}, {status});
  }

  const {email, password, next} = read.value;
  const supabase = await createServerSupabase();

  const {error} = await supabase.auth.signInWithPassword({email, password});

  if (error) {
    // Supabase answers a wrong password and an address with no account
    // identically, and so does this: a sign-in form that distinguishes them is
    // a way to find out who has an account here. Given what this app is used
    // for, that list is worth not handing out.
    const unconfirmed = /not confirmed/i.test(error.message);
    const rateLimited = /rate limit|too many/i.test(error.message);

    return Response.json(
      {
        error: error.message,
        code: unconfirmed
          ? "email_not_confirmed"
          : rateLimited
            ? "rate_limited"
            : "invalid_credentials",
      },
      {status: rateLimited ? 429 : unconfirmed ? 403 : 401},
    );
  }

  return Response.json({signedIn: true, next});
}
