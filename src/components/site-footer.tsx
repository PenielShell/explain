import {useTranslations} from "next-intl";
import {Link} from "@/i18n/navigation";

/**
 * Site-wide footer.
 *
 * § 5 DDG requires the imprint to be"leicht erkennbar, unmittelbar erreichbar
 * und ständig verfügbar" - reachable from every page, not only the home page.
 * That is why this lives in the layout rather than on one route.
 */
export default function SiteFooter() {
  const t = useTranslations("Legal");
  const tFooter = useTranslations("Footer");

  return (
    <footer className="mx-auto w-full max-w-4xl px-6 pt-10 pb-10">
      <hr className="border-0 border-t border-paper/15" />

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link
          href="/impressum"
          className="font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
        >
          {t("impressum")}
        </Link>
        <Link
          href="/datenschutz"
          className="font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
        >
          {t("privacy")}
        </Link>
        <Link
          href="/haftungsausschluss"
          className="font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
        >
          {t("disclaimer")}
        </Link>

        <p className="ml-auto font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink/40">
          {tFooter("builtWith")}
        </p>
      </div>
    </footer>
  );
}
