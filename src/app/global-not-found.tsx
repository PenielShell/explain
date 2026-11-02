import type {Metadata} from "next";
import {headers} from "next/headers";
import {Caveat, Courier_Prime, EB_Garamond} from "next/font/google";
import {hasLocale} from "next-intl";
import {getTranslations} from "next-intl/server";
import {routing} from "@/i18n/routing";
import "./globals.css";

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
      className={`${bodySerif.variable} ${typewriter.variable} ${handwriting.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start justify-center px-6 py-24">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-md text-lg opacity-70">{t("description")}</p>
          <a
            href={`/${locale}`}
            className="mt-8 border-2 border-ink bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp"
          >
            {t("back")}
          </a>
        </main>
      </body>
    </html>
  );
}
