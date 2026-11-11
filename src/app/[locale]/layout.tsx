import {Analytics} from "@vercel/analytics/next";
import type {Metadata, Viewport} from "next";
import {
  Bricolage_Grotesque,
  Schibsted_Grotesk,
  Spline_Sans_Mono,
} from "next/font/google";
import {notFound} from "next/navigation";
import {hasLocale, NextIntlClientProvider} from "next-intl";
import {getTranslations} from "next-intl/server";
import SiteFooter from "@/components/site-footer";
import {routing} from "@/i18n/routing";
import {
  SITE_NAME,
  SITE_ORIGIN,
  canonicalUrl,
  languageAlternates,
  openGraphAlternates,
  openGraphLocale,
} from "@/lib/site";
import "../globals.css";

// Three faces, each doing one job, and none of them a default.
//
// Bricolage Grotesque sets the headings. It is wilful - uneven widths,
// a tight angular bowl on the "a", terminals that do not match - which is
// exactly what the previous face lacked: DM Sans and Inter are the two most
// used sans on the web, and a page set in either reads as nobody's decision.
// Variable, with an optical-size axis, so the display cut is drawn for
// display rather than being body type enlarged.
//
// Schibsted Grotesk sets the body. Humanist and slightly warm, with open
// counters that survive being read on a cracked phone by someone who is
// worried. Character belongs in the headline; the explanation itself should
// get out of the way.
//
// Spline Sans Mono marks anything to be read as data - reference numbers,
// dates, deadlines - and is narrow enough that a long German reference does
// not wrap.
//
// The latin subset only. Every accented character these four languages use
// is Latin-1 - ä ö ü ß, é è ç, ñ, ¿ ¡ - so latin-ext would buy nothing and
// cost a second file per family.
const display = Bricolage_Grotesque({
  variable: "--font-display",
  weight: ["600"],
  subsets: ["latin"],
  display: "swap",
});

const soft = Schibsted_Grotesk({
  variable: "--font-soft",
  weight: ["400", "600"],
  subsets: ["latin"],
  display: "swap",
});

const monoUi = Spline_Sans_Mono({
  variable: "--font-mono-ui",
  weight: ["600"],
  subsets: ["latin"],
  display: "swap",
});

/**
 * Mobile browser chrome is painted with the desk colour, so the app does not
 * end in a strip of unrelated white above the status bar.
 */
export const viewport: Viewport = {
  themeColor: [
    {media: "(prefers-color-scheme: light)", color: "#f1efea"},
    {media: "(prefers-color-scheme: dark)", color: "#141311"},
  ],
  colorScheme: "light dark",
};

// Pre-renders every locale at build time
export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{locale: string}>;
}): Promise<Metadata> {
  const {locale} = await params;
  const resolved = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  const t = await getTranslations({locale: resolved, namespace: "Metadata"});
  const home = await getTranslations({locale: resolved, namespace: "HomePage"});

  const title = t("title");
  const description = t("description");

  return {
    // Makes every relative URL below absolute, which Open Graph requires.
    metadataBase: new URL(SITE_ORIGIN),
    // Inner pages set only their own name; the suffix is applied here once.
    title: {default: `${title}: ${home("title")}`, template: `%s · ${title}`},
    description,
    applicationName: SITE_NAME,
    alternates: {
      canonical: canonicalUrl(resolved),
      languages: languageAlternates(),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: `${title}: ${home("title")}`,
      description,
      url: canonicalUrl(resolved),
      locale: openGraphLocale(resolved),
      alternateLocale: openGraphAlternates(resolved),
    },
    twitter: {
      card: "summary_large_image",
      title: `${title}: ${home("title")}`,
      description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {index: true, follow: true, "max-image-preview": "large"},
    },
    formatDetection: {telephone: false, address: false, email: false},
  };
}

// This is the app's root layout: there is deliberately no `src/app/layout.tsx`
// above it, otherwise `next/root-params` can't read the `[locale]` segment.
export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const {locale} = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    <html
      lang={locale}
      className={`${display.variable} ${soft.variable} ${monoUi.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          {children}
          <SiteFooter />
        </NextIntlClientProvider>

        {/* Vercel Web Analytics. Cookieless: it stores nothing on the
            reader's device, which is why the privacy policy treats it under
            Art. 6(1)(f) rather than as something needing consent. Disclosed
            in section 9 of that policy - adding this without saying so would
            have made "no tracking takes place" untrue. */}
        <Analytics />

        {/* Describes the app to search engines in their own vocabulary. Kept
            here rather than on the page so every route inherits it. */}
        <script
          type="application/ld+json"
          // The payload is built from our own translations, not user input.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "WebSite",
                  "@id": `${SITE_ORIGIN}/#website`,
                  url: SITE_ORIGIN,
                  name: SITE_NAME,
                  inLanguage: locale,
                },
                {
                  "@type": "WebApplication",
                  "@id": `${SITE_ORIGIN}/#app`,
                  name: SITE_NAME,
                  url: canonicalUrl(locale),
                  applicationCategory: "UtilitiesApplication",
                  operatingSystem: "Any",
                  inLanguage: routing.locales,
                  offers: {"@type": "Offer", price: "0", priceCurrency: "EUR"},
                },
              ],
            }),
          }}
        />
      </body>
    </html>
  );
}
