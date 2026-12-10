import type {Metadata} from "next";
import {getTranslations} from "next-intl/server";
import {hasLocale} from "next-intl";
import {redirect} from "next/navigation";
import ClaimPendingLetter from "@/components/claim-pending-letter";
import SignedInBar from "@/components/signed-in-bar";
import {Link} from "@/i18n/navigation";
import {routing} from "@/i18n/routing";
import {groupBySender, listLetters} from "@/lib/letters-repo";
import {createServerSupabase, getCurrentUser} from "@/lib/supabase-server";

export const dynamic ="force-dynamic";


export async function generateMetadata({
  params,
}: {
  params: Promise<{locale: string}>;
}): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({
    locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale,
    namespace: "Archive",
  });
  return {
    title: t("title"),
    // Behind a login, so it must never be indexed. robots.txt disallows it
    // too; this is the belt to that braces, since a disallowed URL can still
    // be indexed from an external link.
    robots: {index: false, follow: false},
  };
}

export default async function ArchivePage({
  params,
  searchParams,
}: {
  params: Promise<{locale: string}>;
  searchParams: Promise<{q?: string}>;
}) {
  const {locale} = await params;
  const {q} = await searchParams;

  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/sign-in?next=/letters`);

  const t = await getTranslations("Archive");
  const supabase = await createServerSupabase();
  const letters = await listLetters(supabase, {search: q});
  const groups = groupBySender(letters, t("unknownSender"));

  return (
    <>
      <SignedInBar />

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-mono text-sm uppercase tracking-[0.2em] text-canvas-ink/80">
            {t("title")}
          </h1>
          <Link
            href="/letters/new"
            className="border-2 border-canvas-ink/40 px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-canvas-ink/80 transition-colors hover:border-canvas-ink hover:text-canvas-ink"
          >
            {t("explainOne")}
          </Link>
        </div>

        <div className="mt-6">
          <ClaimPendingLetter />
        </div>

        {/* A plain GET form, so search survives a reload and is shareable. */}
        <form className="mt-6 flex flex-wrap gap-2">
          <label className="flex-1 min-w-55">
            <span className="sr-only">{t("searchLabel")}</span>
            <input
              type="search"
              name="q"
              defaultValue={q ??""}
              placeholder={t("searchPlaceholder")}
              className="w-full border-0 border-b-2 border-canvas-ink/30 bg-transparent px-1 py-2 text-base text-canvas-ink placeholder:text-canvas-ink/40 focus-visible:border-canvas-ink focus-visible:outline-none"
            />
          </label>
          <button
            type="submit"
            className="border-2 border-canvas-ink/40 px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-canvas-ink/80 transition-colors hover:border-canvas-ink hover:text-canvas-ink"
          >
            {t("search")}
          </button>
          {q ? (
            <Link
              href="/letters"
              className="self-center font-mono text-xs uppercase tracking-wider text-canvas-ink/60 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
            >
              {t("clear")}
            </Link>
          ) : null}
        </form>

        {groups.length === 0 ? (
          <p className="mt-10 font-mono text-sm text-canvas-ink/60">
            {q ? t("emptySearch", {query: q}) : t("empty")}
          </p>
        ) : (
          <div className="mt-10 flex flex-col gap-8">
            {groups.map((group) => (
              <section key={group.sender} className="sheet reveal px-6 py-5">
                <div className="flex items-baseline justify-between gap-3 border-b border-ink-faint/30 pb-2">
                  <h2 className="letterhead truncate text-[0.75rem]">
                    {group.sender}
                  </h2>
                  <span className="shrink-0 font-mono text-[0.65rem] text-ink-faint">
                    {t("letterCount", {count: group.letters.length})}
                  </span>
                </div>

                <ul className="mt-3 flex flex-col gap-2">
                  {group.letters.map((letter) => {
                    const due = letter.deadlines?.[0]?.due_on ?? null;
                    return (
                      <li key={letter.id}>
                        <Link
                          href={`/letters/${letter.id}`}
                          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-dotted border-ink-faint/40 py-2.5 transition-colors hover:border-stamp hover:text-stamp"
                        >
                          <span className="min-w-0 flex-1 truncate text-base">
                            {letter.title ?? letter.reference_code ?? t("open")}
                          </span>
                          <span className="shrink-0 font-mono text-[0.65rem] uppercase tracking-wider text-ink-faint">
                            {due
                              ? t("dueOn", {date: new Date(`${due}T00:00:00Z`)})
                              : t("noDeadline")}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
