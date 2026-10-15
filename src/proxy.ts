import {hasLocale} from 'next-intl';
import createMiddleware from 'next-intl/middleware';
import type {NextRequest} from 'next/server';
import {routing} from './i18n/routing';

// Negotiates the locale and redirects `/` to `/<locale>`.
// Named `proxy.ts` because Next.js 16 renamed `middleware.ts`.
const handleI18nRouting = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  // `global-not-found.tsx` renders outside the `[locale]` segment, so it can't
  // read the locale from the route. Pass it along as a request header.
  const segment = request.nextUrl.pathname.split('/')[1];
  const locale = hasLocale(routing.locales, segment)
    ? segment
    : routing.defaultLocale;

  request.headers.set('x-app-locale', locale);

  return handleI18nRouting(request);
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/trpc`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
};
