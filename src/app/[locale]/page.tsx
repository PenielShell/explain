import {useTranslations} from "next-intl";
import LocaleSwitcher from "@/components/locale-switcher";
import Logo from "@/components/logo";
import {Link} from "@/i18n/navigation";

const FEATURE_KEYS = [
  "photo",
  "clarity",
  "structure",
  "deadlines",
  "sources",
  "drafts",
  "archive",
  "questions",
  "languages",
  "privacy",
] as const;

// A fixed date rather than `new Date()`: the page is statically rendered, so
// the formatted output has to be deterministic at build time.
const LAST_UPDATED = new Date("2026-10-13T00:00:00Z");

export default function HomePage() {
  const t = useTranslations("HomePage");
  const tNav = useTranslations("Nav");
  const tFeatures = useTranslations("Features");
  const tAuth = useTranslations("Auth");

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:uppercase focus:text-paper"
      >
        {tNav("skipToContent")}
      </a>

      {/* The masthead sits on the desk, not on the paper. */}
      <header className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-6">
        <span className="flex items-center gap-2.5">
          <Logo className="size-6 shrink-0" />
          <span className="font-mono text-sm uppercase tracking-[0.2em] text-paper/80">
            Explain
          </span>
        </span>
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-5">
          <a
            className="hidden font-mono text-xs uppercase tracking-wider text-paper/60 transition-colors hover:text-paper sm:block"
            href="#features"
          >
            {tNav("features")}
          </a>
          <a
            className="hidden font-mono text-xs uppercase tracking-wider text-paper/60 transition-colors hover:text-paper sm:block"
            href="#features"
          >
            {tNav("docs")}
          </a>
          {/* A returning reader needs this before they need anything else on
              the page, so it sits in the masthead rather than below. */}
          <Link
            className="font-mono text-xs uppercase tracking-wider text-paper/80 underline decoration-dotted underline-offset-4 transition-colors hover:text-paper"
            href="/sign-in"
          >
            {tAuth("signIn")}
          </Link>
          <LocaleSwitcher />
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-6 pb-16">
        {/* The headline panel. Flush, square, and led by the accent rule. */}
        <article className="sheet sheet-lead settle px-7 py-12 sm:px-14 sm:py-20">
          <p className="stamp stamp-press text-[0.65rem]">{t("eyebrow")}</p>

          {/* Display type this large has to be told it may break. German
              sets the limit - "Behördenbriefe" and friends do not fit a
              320px screen at this size, and uppercase cannot be hyphenated
              by eye. hyphens-auto uses the lang on <html>, which is why the
              break lands in the right place in all four languages. */}
          <h1 className="mt-7 max-w-3xl text-[2.25rem]/[1] font-extrabold tracking-[-0.03em] text-balance uppercase hyphens-auto [overflow-wrap:anywhere] sm:text-6xl/[0.95] lg:text-7xl/[0.92]">
            {t("title")}
          </h1>

          <hr className="ink-rule mt-8" />

          <p className="mt-6 max-w-xl text-lg/relaxed text-ink-soft sm:text-xl/relaxed">
            {t("subtitle")}
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/letters/new"
              className="press border-2 border-ink bg-ink px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-paper hover:bg-stamp hover:border-stamp"
            >
              {t("primaryCta")}
            </Link>
            <a
              href="#features"
              className="underline-draw pb-0.5 font-mono text-xs uppercase tracking-widest text-ink-soft transition-colors hover:text-stamp"
            >
              {t("secondaryCta")}
            </a>
          </div>

          {/* An email and a password, so getting back to a saved letter does
              not depend on an emailed link arriving and still being valid. */}
          <p className="mt-6 text-base/relaxed text-ink-soft">
            <Link
              href={{pathname: "/sign-in", query: {mode: "signup"}}}
              className="underline decoration-dotted underline-offset-4 transition-colors hover:text-stamp"
            >
              {t("createAccount")}
            </Link>
            {" — "}
            {t("accountWhy")}
          </p>

          <p className="mt-12 font-mono text-[0.65rem] uppercase tracking-wider text-ink-faint">
            {t("lastUpdated", {date: LAST_UPDATED})}
          </p>
        </article>

        {/* Features as three filing cards. */}
        <section id="features" className="mt-10">
          <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-paper/70">
            {tFeatures("heading")}
          </h2>
          {/* Index cards in a tray. The slight, alternating tilt is capped so
              ten cards never read as a mess, and is dropped entirely on narrow
              screens where rotation would push a card off the edge. */}
          {/* A single bordered block divided by hairlines, rather than ten
              floating cards: the grid itself is the structure. Negative
              margins collapse the shared edges so no rule is drawn twice. */}
          {/* The rules between cells are the grid's own 1px gaps showing the
              dark container through, rather than borders on each cell. With
              borders, the count of columns decides which edges to draw and
              the last short row always gets it wrong; this is correct at
              one, two or three columns with no per-cell logic at all. */}
          <ul className="mt-5 grid gap-px border border-ink bg-ink sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_KEYS.map((key, index) => (
              <li
                key={key}
                className="reveal bg-paper px-6 py-7"
                style={{"--i": index % 3} as React.CSSProperties}
              >
                <span className="letterhead block tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-3 text-lg font-bold tracking-tight uppercase">
                  {tFeatures(`${key}.title`)}
                </h3>
                <p className="mt-2 text-base/relaxed text-ink-soft">
                  {tFeatures(`${key}.description`)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>

    </>
  );
}
