import type {Metadata} from "next";
import {headers} from "next/headers";
import {
  Bricolage_Grotesque,
  Schibsted_Grotesk,
  Spline_Sans_Mono,
} from "next/font/google";
import {hasLocale} from "next-intl";
import {getTranslations} from "next-intl/server";
import {routing} from "@/i18n/routing";
import "./globals.css";

// The same three faces as the main layout, declared again because this file
// owns its own <html> and never renders inside that layout.
//
// They were still EB Garamond, Courier Prime and Caveat - the original
// vintage theme - through two redesigns. Nothing pointed at them any more,
// but being declared here put three unused families into the shared bundle
// and eleven font files into every page's preloads.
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

// This file owns the whole 404 document, including `<html>`. It renders outside
// the `[locale]` segment, so the locale comes from the header that `proxy.ts`
// sets rather than from the route.
async function getLocale() {
  const locale = (await headers()).get("x-app-locale");
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({
    locale: await getLocale(),
    namespace: "NotFound",
  });

  return {title: t("title")};
}

export default async function GlobalNotFound() {
  const locale = await getLocale();
  const t = await getTranslations({locale, namespace: "NotFound"});

  return (
    <html
      lang={locale}
      className={`${display.variable} ${soft.variable} ${monoUi.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start justify-center px-6 py-24">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-md text-lg opacity-70">{t("description")}</p>
          <a
            href={`/${locale}`}
            className="mt-8 bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:bg-stamp"
          >
            {t("back")}
          </a>
        </main>
      </body>
    </html>
  );
}
