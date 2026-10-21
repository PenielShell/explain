import type {Metadata} from "next";
import {Caveat, Courier_Prime, EB_Garamond} from "next/font/google";
import {notFound} from "next/navigation";
import {hasLocale, NextIntlClientProvider} from "next-intl";
import {getTranslations} from "next-intl/server";
import {routing} from "@/i18n/routing";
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
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: "Metadata",
  });

  return {
    title: t("title"),
    description: t("description"),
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
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
