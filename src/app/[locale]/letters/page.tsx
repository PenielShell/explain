import type {Metadata} from "next";
import {getTranslations} from "next-intl/server";
import {hasLocale} from "next-intl";
import {redirect} from "next/navigation";
import ClaimPendingLetter from "@/components/claim-pending-letter";
import {Link} from "@/i18n/navigation";
import {routing} from "@/i18n/routing";
import {groupBySender, listLetters} from "@/lib/letters-repo";
import {createServerSupabase, getCurrentUser} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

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
  return {title: t("title")};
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
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <Link
          href="/letters/new"
          className="rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-85"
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
            defaultValue={q ?? ""}
            placeholder={t("searchPlaceholder")}
            className="w-full rounded-xl border border-black/10 bg-transparent px-4 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none dark:border-white/15"
          />
        </label>
        <button
          type="submit"
          className="rounded-xl border border-black/10 px-5 py-2.5 text-sm font-medium transition-colors hover:border-black/25 dark:border-white/15"
        >
          {t("search")}
        </button>
        {q ? (
          <Link
            href="/letters"
            className="self-center text-sm underline underline-offset-4 opacity-60 hover:opacity-100"
          >
            {t("clear")}
          </Link>
        ) : null}
      </form>

      {groups.length === 0 ? (
        <p className="mt-10 opacity-60">
          {q ? t("emptySearch", {query: q}) : t("empty")}
        </p>
      ) : (
        <div className="mt-10 flex flex-col gap-8">
          {groups.map((group) => (
            <section key={group.sender}>
              <div className="flex items-baseline justify-between gap-3 border-b border-black/5 pb-2 dark:border-white/10">
                <h2 className="truncate font-semibold">{group.sender}</h2>
                <span className="shrink-0 text-xs opacity-50">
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
                        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl border border-black/5 px-4 py-3 transition-colors hover:border-black/20 dark:border-white/10 dark:hover:border-white/25"
                      >
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {letter.title ?? letter.reference_code ?? t("open")}
                        </span>
                        <span className="shrink-0 text-xs opacity-60">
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
  );
}
