import {useTranslations} from "next-intl";
import LocaleSwitcher from "@/components/locale-switcher";
import {Link} from "@/i18n/navigation";

const FEATURE_KEYS = ["clarity", "structure", "languages"] as const;

// A fixed date rather than `new Date()`: the page is statically rendered, so
// the formatted output has to be deterministic at build time.
const LAST_UPDATED = new Date("2026-10-13T00:00:00Z");

export default function HomePage() {
  const t = useTranslations("HomePage");
  const tNav = useTranslations("Nav");
  const tFeatures = useTranslations("Features");
  const tFooter = useTranslations("Footer");

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        {tNav("skipToContent")}
      </a>

      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-6">
        <span className="text-base font-semibold tracking-tight">Explain</span>
        <nav className="flex items-center gap-5 text-sm">
          <a className="hidden opacity-70 transition-opacity hover:opacity-100 sm:block" href="#features">
            {tNav("features")}
          </a>
          <a className="hidden opacity-70 transition-opacity hover:opacity-100 sm:block" href="#features">
            {tNav("docs")}
          </a>
          <LocaleSwitcher />
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6">
        <section className="py-16 sm:py-24">
          <p className="mb-5 inline-flex rounded-full border border-black/10 px-3 py-1 text-xs font-medium tracking-wide uppercase opacity-70 dark:border-white/15">
            {t("eyebrow")}
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            {t("title")}
          </h1>
          <p className="mt-6 max-w-2xl text-lg/relaxed opacity-70 sm:text-xl/relaxed">
            {t("subtitle")}
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link
              href="/letters/new"
              className="rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85"
            >
              {t("primaryCta")}
            </Link>
            <a
              href="#features"
              className="rounded-full border border-black/10 px-6 py-3 text-sm font-medium transition-colors hover:border-black/25 dark:border-white/15 dark:hover:border-white/30"
            >
              {t("secondaryCta")}
            </a>
          </div>

          {/* Both lines read as full sentences, so they need no term/definition
              pairing - a <dl> here meant an sr-only <dt> that duplicated its
              <dd>, and screen readers announced each stat twice. */}
          <ul className="mt-12 flex flex-wrap gap-x-10 gap-y-2 text-sm opacity-60">
            <li>{t("stat", {count: 1284})}</li>
            <li>{t("lastUpdated", {date: LAST_UPDATED})}</li>
          </ul>
        </section>

        <section id="features" className="border-t border-black/5 py-16 dark:border-white/10">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {tFeatures("heading")}
          </h2>
          <ul className="mt-10 grid gap-6 sm:grid-cols-3">
            {FEATURE_KEYS.map((key) => (
              <li
                key={key}
                className="rounded-2xl border border-black/5 p-6 dark:border-white/10"
              >
                <h3 className="text-base font-semibold">{tFeatures(`${key}.title`)}</h3>
                <p className="mt-2 text-sm/relaxed opacity-70">
                  {tFeatures(`${key}.description`)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-5xl px-6 py-10 text-sm opacity-60">
        {tFooter("builtWith")}
      </footer>
    </>
  );
}
