import type {Metadata} from "next";
import {getTranslations} from "next-intl/server";
import {hasLocale} from "next-intl";
import LetterUpload from "@/components/letter-upload";
import SignedInBar from "@/components/signed-in-bar";
import {Link} from "@/i18n/navigation";
import {routing} from "@/i18n/routing";
import {getCurrentUser} from "@/lib/supabase-server";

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

export default async function NewLetterPage({
  params,
}: {
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: "Upload",
  });

  // Read here rather than in the client: the upload component needs to know
  // whether to offer a plain "save" or the whole sign-in-by-email detour.
  const user = await getCurrentUser();

  return (
    <>
      <SignedInBar />

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12 sm:py-16">
        {/* A link to the start page rather than history.back(): this page is in
            the sitemap, so a reader can arrive here straight from a search
            result, and going "back" would then leave the site entirely. */}
        <Link
          href="/"
          className="font-mono text-xs uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
        >
          {t("back")}
        </Link>
        <div className="mt-6">
          <LetterUpload signedIn={Boolean(user)} />
        </div>
      </main>
    </>
  );
}
