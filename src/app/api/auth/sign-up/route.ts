import {SENT_AT_PARAM} from "@/lib/auth-links";
import {readCredentials} from "@/lib/auth-credentials";
import {checkPassword} from "@/lib/password";
import {createServerSupabase, isAuthConfigured} from "@/lib/supabase-server";

/**
 * Creates an account with an email address and a password.
 *
 * Whether the reader is signed in straight away depends on one Supabase
 * setting, "Confirm email". With it on - which it should be, or anyone can
 * open an account on an address they do not own - Supabase sends a
 * confirmation link and there is no session until it is opened. The response
 * says which of the two happened so the form can show the right thing.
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

  const {email, password, locale, next} = read.value;

  // Re-checked here: the browser checks first so the reader does not wait on a
  // request to be told, but nothing stops a caller skipping that.
  const problem = checkPassword(password);
  if (problem) {
    return Response.json(
      {error: "That password cannot be used.", code: `password_${problem}`},
      {status: 400},
    );
  }

  const supabase = await createServerSupabase();

  const {data, error} = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${new URL(request.url).origin}/auth/confirm?locale=${locale}&next=${encodeURIComponent(next)}&${SENT_AT_PARAM}=${Date.now()}`,
    },
  });

  if (error) {
    const rateLimited = /rate limit|too many|seconds/i.test(error.message);
    const weak = /password/i.test(error.message);

    return Response.json(
      {
        error: error.message,
        code: rateLimited
          ? "rate_limited"
          : weak
            ? "password_rejected"
            : "sign_up_failed",
      },
      {status: rateLimited ? 429 : 400},
    );
  }

  // A session means confirmation is switched off and they are already in.
  if (data.session) return Response.json({signedIn: true, next});

  // No session and no error. This is also what Supabase returns for an address
  // that already has an account - deliberately, so that sign-up cannot be used
  // to discover who is registered. The honest thing is to answer the same way
  // it does: say a link has been sent, which is true for a new address, and
  // reveals nothing either way.
  return Response.json({confirmationSent: true});
}
