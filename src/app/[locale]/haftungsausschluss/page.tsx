import type {Metadata} from "next";
import {hasLocale} from "next-intl";
import LegalDocumentView from "@/components/legal-document";
import {routing} from "@/i18n/routing";
import {getLegalDocument} from "@/lib/legal/content";
import {isOperatorComplete} from "@/lib/legal/operator";
import {canonicalUrl, languageAlternates} from "@/lib/site";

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
  const document = getLegalDocument("disclaimer", resolved);

  return {
    title: document.title,
    alternates: {
      canonical: canonicalUrl(resolved, "haftungsausschluss"),
      languages: languageAlternates("haftungsausschluss"),
    },
    // An imprint still carrying placeholders must not be indexed: it would
    // advertise an operator identification that does not exist.
    robots: isOperatorComplete()
      ? {index: true, follow: true}
      : {index: false, follow: false},
  };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;
  const resolved = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
      <LegalDocumentView document={getLegalDocument("disclaimer", resolved)} />
    </main>
  );
}
