import {createServerClient} from "@supabase/ssr";
import {hasLocale} from "next-intl";
import createMiddleware from "next-intl/middleware";
import {NextResponse, type NextRequest} from "next/server";
import {routing} from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/**
 * Runs on every page request and does two jobs.
 *
 * Named `proxy.ts` because Next.js 16 renamed `middleware.ts`.
 */
export default async function proxy(request: NextRequest) {
  // `global-not-found.tsx` renders outside the `[locale]` segment, so it can't
  // read the locale from the route. Pass it along as a request header.
  const segment = request.nextUrl.pathname.split("/")[1];
  const locale = hasLocale(routing.locales, segment)
    ? segment
    : routing.defaultLocale;

  request.headers.set("x-app-locale", locale);

  // A sign-in link can arrive on the wrong path. Supabase falls back to the
  // project's Site URL whenever `emailRedirectTo` is not in its allowed
  // redirect list, which drops the reader on the start page with the code
  // still in the query string and no session - the link appears to do
  // nothing. Forward it to the callback so it works regardless.
  const params = request.nextUrl.searchParams;
  if (params.has("code") || params.has("token_hash")) {
    const callback = request.nextUrl.clone();
    callback.pathname = "/auth/confirm";
    // The callback needs a locale; the one in the path is the best guess when
    // Supabase dropped the original query string.
    if (!callback.searchParams.has("locale")) {
      callback.searchParams.set("locale", locale);
    }
    return NextResponse.redirect(callback);
  }

  const response = handleI18nRouting(request);

  // Supabase access tokens last an hour. Refreshing here is what keeps a
  // signed-in reader signed in; without it their session would simply expire
  // mid-session and the archive would start returning nothing.
  //
  // The refreshed cookies have to be copied onto the response next-intl
  // produced - it may be a redirect, and a redirect that drops the new cookies
  // would log the reader out on their next navigation.
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const {name, value, options} of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  try {
    await supabase.auth.getUser();
  } catch {
    // A refresh failure must not take the whole page down; the reader just
    // appears signed out.
  }

  return response;
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/auth`, `/trpc`, `/_next` or `/_vercel`
  // - … Next's extensionless metadata routes (`/apple-icon`, `/icon`, …)
  // - … the ones containing a dot (e.g. `robots.txt`)
  //
  // `/auth` is excluded because the magic-link callback lives there and must
  // not be locale-prefixed. With `localePrefix: "always"`, next-intl would
  // redirect /auth/confirm to /en/auth/confirm - a route that does not exist -
  // and every sign-in link would 404.
  //
  // The metadata routes need naming explicitly because the dot rule does not
  // save them: `/icon.svg` has an extension, but `/apple-icon` does not, so it
  // was being redirected to `/en/apple-icon` and 404ing. Browsers request
  // these without ever visiting a page, so nothing in the UI would have shown
  // it was broken.
  matcher:
    "/((?!api|auth|trpc|_next|_vercel|icon|apple-icon|manifest|.*\\..*).*)",
};
