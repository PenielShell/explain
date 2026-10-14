import type {Metadata} from "next";
import {headers} from "next/headers";
import {Geist, Geist_Mono} from "next/font/google";
import {hasLocale} from "next-intl";
import {getTranslations} from "next-intl/server";
import {routing} from "@/i18n/routing";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start justify-center px-6 py-24">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-4 max-w-md text-lg opacity-70">{t("description")}</p>
          <a
            href={`/${locale}`}
            className="mt-8 rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85"
          >
            {t("back")}
          </a>
        </main>
      </body>
    </html>
  );
}
