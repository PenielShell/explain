import {getTranslations} from "next-intl/server";
import {Link} from "@/i18n/navigation";
import {MAGIC_LINK_TTL_MINUTES} from "@/lib/auth-links";

// A dead end in a sign-in flow, so there is nothing here worth indexing.
// robots.txt disallows it too; this is the belt to that braces, since a
// disallowed URL can still be indexed from an external link.
export const metadata = {robots: {index: false, follow: false}};

/**
 * Where an expired sign-in link lands.
 *
 * Its own page rather than an error on the sign-in form, because the reader
 * arrives here by clicking something they expected to work. They need to be
 * told what happened before being asked to do anything, and the one thing
 * they can do about it has to be immediately to hand.
 */
export default async function LinkExpiredPage({
  searchParams,
}: {
  searchParams: Promise<{next?: string}>;
}) {
  const {next} = await searchParams;
  const t = await getTranslations("LinkExpired");

  // Carried through so a fresh link returns them where the first one would
  // have: usually the letter they were part-way through saving.
  const destination = next?.startsWith("/") ? next : "/letters";

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-6 py-16">
      <article className="sheet settle rounded-sm px-7 py-9">
        {/* A franked stamp: the letter arrived, just too late to be any use. */}
        <p className="stamp stamp-press text-[0.65rem]">{t("eyebrow")}</p>

        <h1 className="mt-6 text-3xl font-medium tracking-tight">
          {t("title")}
        </h1>

        <p className="mt-4 text-base/relaxed text-ink-soft">
          {t("body", {minutes: MAGIC_LINK_TTL_MINUTES})}
        </p>

        <p className="mt-3 text-base/relaxed text-ink-soft">
          {t("reassurance")}
        </p>

        <hr className="ink-rule mt-8" />

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            href={{pathname: "/sign-in", query: {next: destination}}}
            className="press border-2 border-ink bg-ink px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-paper hover:border-stamp hover:bg-stamp"
          >
            {t("requestNew")}
          </Link>
          <Link
            href="/"
            className="underline-draw pb-0.5 font-mono text-xs uppercase tracking-widest text-ink-soft transition-colors hover:text-stamp"
          >
            {t("backHome")}
          </Link>
        </div>

        <p className="mt-8 font-mono text-[0.65rem] text-ink-faint">
          {t("tip")}
        </p>
      </article>
    </main>
  );
}
