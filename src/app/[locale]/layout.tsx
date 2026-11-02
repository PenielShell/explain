import {Analytics} from "@vercel/analytics/next";
import {SpeedInsights} from "@vercel/speed-insights/next";
import type {Metadata, Viewport} from "next";
import {Caveat, Courier_Prime, EB_Garamond} from "next/font/google";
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

// A letter press, not a UI. Garamond for the body because it is what printed
// correspondence actually looked like; Courier Prime for anything that would
// have been typed or stamped - reference numbers, letterheads, urgency stamps;
// Caveat for the few marks a person would have made by hand.
const bodySerif = EB_Garamond({
  variable: "--font-serif-body",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const typewriter = Courier_Prime({
  variable: "--font-typewriter",
  weight: ["400", "700"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const handwriting = Caveat({
  variable: "--font-handwriting",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/**
 * Mobile browser chrome is painted with the desk colour, so the app does not
 * end in a strip of unrelated white above the status bar.
 */
export const viewport: Viewport = {
  themeColor: [
    {media: "(prefers-color-scheme: light)", color: "#35291f"},
    {media: "(prefers-color-scheme: dark)", color: "#1a1410"},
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
      className={`${bodySerif.variable} ${typewriter.variable} ${handwriting.variable} h-full antialiased`}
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
        <SpeedInsights />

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
