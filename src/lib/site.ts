import {routing} from "@/i18n/routing";

/**
 * The canonical origin.
 *
 * Search engines need one absolute origin to attribute everything to. Vercel
 * gives preview deployments their own hostname, so without a fixed value every
 * preview would advertise itself as canonical and compete with production.
 */
export const SITE_ORIGIN =
  process.env.APP_ORIGIN?.replace(/\/$/, "") ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const SITE_NAME = "Explain";

/**
 * Open Graph wants a language_TERRITORY tag, which a bare locale code is not.
 *
 * A locale with no entry falls back to the default locale's tag rather than to
 * a guess, so adding a language without adding it here is visible as the wrong
 * label rather than as a malformed one.
 */
const OG_LOCALES: Record<string, string> = {
  en: "en_US",
  de: "de_DE",
  es: "es_ES",
  fr: "fr_FR",
};

export function openGraphLocale(locale: string): string {
  return OG_LOCALES[locale] ?? OG_LOCALES[routing.defaultLocale];
}

/** The other locales' Open Graph tags, for `alternateLocale`. */
export function openGraphAlternates(locale: string): string[] {
  return routing.locales
    .filter((other) => other !== locale)
    .map((other) => openGraphLocale(other));
}

/** Pages behind a login, which must never be indexed. */
export const PRIVATE_PATHS = [
  "/letters",
  "/account",
  "/sign-in",
  "/link-expired",
];

/**
 * `hreflang` alternates for one path.
 *
 * This is the part of i18n SEO most sites get wrong: without it Google treats
 * /en and /de as duplicate pages competing with each other, instead of two
 * versions of one page. `x-default` points at the default locale for readers
 * whose language we do not serve.
 */
export function languageAlternates(path = ""): Record<string, string> {
  const clean = path.replace(/^\/|\/$/g, "");
  const suffix = clean ? `/${clean}` : "";

  const alternates: Record<string, string> = {};
  for (const locale of routing.locales) {
    alternates[locale] = `${SITE_ORIGIN}/${locale}${suffix}`;
  }
  alternates["x-default"] = `${SITE_ORIGIN}/${routing.defaultLocale}${suffix}`;

  return alternates;
}

export function canonicalUrl(locale: string, path = ""): string {
  const clean = path.replace(/^\/|\/$/g, "");
  return `${SITE_ORIGIN}/${locale}${clean ? `/${clean}` : ""}`;
}
