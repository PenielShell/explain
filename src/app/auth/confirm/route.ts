import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";
import {NextResponse, type NextRequest} from "next/server";
import {routing} from "@/i18n/routing";

/**
 * Where the magic link lands.
 *
 * Deliberately outside the `[locale]` segment: the link is built by Supabase
 * and lives in an email, so it must not depend on the locale prefix. The
 * locale travels as a query parameter instead.
 */
export async function GET(request: NextRequest) {
  const {searchParams, origin} = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const localeParam = searchParams.get("locale");
  const next = searchParams.get("next");

  const locale = routing.locales.includes(
    localeParam as (typeof routing.locales)[number],
  )
    ? localeParam
    : routing.defaultLocale;

  const destination = next?.startsWith("/") ? next : "/letters";
  const failure = `${origin}/${locale}/sign-in?error=link`;

  if (!tokenHash || type !== "email") {
    return NextResponse.redirect(failure);
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.redirect(failure);

  // Redirect first, then hand the client to the cookie writer, so the session
  // cookies land on the response the browser actually follows.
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

  const {error} = await supabase.auth.verifyOtp({
    type: "email",
    token_hash: tokenHash,
  });

  if (error) return NextResponse.redirect(failure);

  return response;
}
