import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";
import {NextResponse, type NextRequest} from "next/server";
import {SENT_AT_PARAM, isLinkExpired} from "@/lib/auth-links";
import {routing} from "@/i18n/routing";

/**
 * Where the magic link lands.
 *
 * Deliberately outside the `[locale]` segment: the link is built by Supabase
 * and lives in an email, so it must not depend on a locale prefix. The locale
 * travels as a query parameter instead. `src/proxy.ts` excludes `/auth` from
 * the i18n middleware for the same reason - without that exclusion every link
 * gets redirected to `/en/auth/confirm` and 404s.
 *
 * Handles both link shapes Supabase can send:
 *
 * - `?code=...` - the PKCE flow, which is what `@supabase/ssr` uses by
 *   default. Exchanged for a session using the verifier cookie set when the
 *   link was requested.
 * - `?token_hash=...&type=...` - the older OTP flow, still produced by
 *   dashboard-generated links and by some email template configurations.
 */
export async function GET(request: NextRequest) {
  const {searchParams, origin} = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const localeParam = searchParams.get("locale");
  const next = searchParams.get("next");

  const locale = routing.locales.includes(
    localeParam as (typeof routing.locales)[number],
  )
    ? localeParam
    : routing.defaultLocale;

  // Only same-site paths, so the link can't be turned into an open redirect.
  const destination = next?.startsWith("/") ? next : "/letters";
  const failure = (reason: string) =>
    NextResponse.redirect(`${origin}/${locale}/sign-in?error=${reason}`);

  // Its own page, not an error on the sign-in form: "your link ran out" is a
  // different thing from "that link was broken", and the reader can only act
  // on the first if we say so.
  const expired = () =>
    NextResponse.redirect(
      `${origin}/${locale}/link-expired?next=${encodeURIComponent(destination)}`,
    );

  if (!code && !tokenHash) return failure("link");

  // Checked before the exchange, so a stale link costs nothing and gets a
  // definite answer rather than Supabase's "invalid or has expired".
  if (isLinkExpired(searchParams.get(SENT_AT_PARAM))) return expired();

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return failure("config");

  // Build the redirect first, so the session cookies land on the response the
  // browser actually follows.
  const response = NextResponse.redirect(`${origin}/${locale}${destination}`);
  const cookieStore = await cookies();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const {name, value, options} of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {error} = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({
        type: (type as "email" | "magiclink" | "recovery") ?? "email",
        token_hash: tokenHash!,
      });

  if (error) {
    console.error("[auth] could not establish a session:", error.message);

    // Supabase says "Email link is invalid or has expired" for both, so a
    // link that got past the stamp check and still fails this way is treated
    // as expired: it is far the likelier of the two, and the page offers a
    // fresh link either way.
    if (/expired/i.test(error.message)) return expired();

    // Supabase says precisely what this one is: the verifier cookie set when
    // the link was requested is not in this browser. That means the link was
    // opened somewhere else - typically a mail app's in-app viewer rather
    // than the browser the reader asked from. Calling it expired would send
    // them round the same loop for ever, because a new link fails the same
    // way until they change *where* they open it.
    if (/verifier/i.test(error.message)) return failure("browser");

    return failure("link");
  }

  return response;
}
