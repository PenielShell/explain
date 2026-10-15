import type {Metadata} from "next";
import {getTranslations} from "next-intl/server";
import {hasLocale} from "next-intl";
import LetterUpload from "@/components/letter-upload";
import {routing} from "@/i18n/routing";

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
    namespace: "Upload",
  });

  return {title: t("title"), description: t("subtitle")};
}

export default function NewLetterPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12 sm:py-16">
      <LetterUpload />
    </main>
  );
}
