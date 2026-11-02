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
        {/* The headline letter, lying very slightly askew as paper does. */}
        <article className="sheet settle rotate-[-0.35deg] rounded-sm px-7 py-10 sm:px-14 sm:py-16">
          <p className="stamp stamp-press text-[0.65rem]">{t("eyebrow")}</p>

          <h1 className="mt-6 max-w-2xl text-4xl/[1.1] font-medium tracking-tight text-balance sm:text-6xl/[1.05]">
            {t("title")}
          </h1>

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

          <hr className="ink-rule mt-12" />

          <p className="mt-4 font-mono text-[0.65rem] uppercase tracking-wider text-ink-faint">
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
          <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_KEYS.map((key, index) => (
              <li
                key={key}
                className="sheet reveal lift rounded-sm px-5 py-6 sm:rotate-(--tilt)"
                style={
                  {
                    "--tilt": `${((index % 3) - 1) * 0.35}deg`,
                    "--i": index % 3,
                  } as React.CSSProperties
                }
              >
                <h3 className="letterhead text-[0.7rem]">
                  {tFeatures(`${key}.title`)}
                </h3>
                <p className="mt-2.5 text-base/relaxed text-ink-soft">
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
