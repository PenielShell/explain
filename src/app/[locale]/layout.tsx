import {Analytics} from "@vercel/analytics/next";
import type {Metadata, Viewport} from "next";
import {Archivo, IBM_Plex_Mono} from "next/font/google";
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

// Two faces, no ornament. Archivo is a grotesque that holds together from a
// 12px label to a 72px headline, which is what carries this layout - the type
// is the design, so it has to be strong at display size and still plain at
// reading size. Variable, so the weight jump costs no extra request.
//
// IBM Plex Mono labels anything the reader should treat as data: reference
// numbers, dates, section markers, deadlines.
//
// latin-ext matters here and not only for German: the app also runs in
// Spanish and French.
const grotesque = Archivo({
  variable: "--font-grotesque",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const monoUi = IBM_Plex_Mono({
  variable: "--font-mono-ui",
  weight: ["400", "500", "600"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

/**
 * Mobile browser chrome is painted with the desk colour, so the app does not
 * end in a strip of unrelated white above the status bar.
 */
export const viewport: Viewport = {
  themeColor: [
    {media: "(prefers-color-scheme: light)", color: "#0d0d0c"},
    {media: "(prefers-color-scheme: dark)", color: "#000000"},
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
      className={`${grotesque.variable} ${monoUi.variable} h-full antialiased`}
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
