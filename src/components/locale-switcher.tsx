"use client";

import {useTransition} from "react";
import {useLocale, useTranslations} from "next-intl";
import {usePathname, useRouter} from "@/i18n/navigation";
import {routing} from "@/i18n/routing";

// Swaps the locale prefix on the current path, keeping the reader in place.
export default function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const activeLocale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t("label")}</span>
      <select
        className="appearance-none border-b border-canvas-ink/30 bg-transparent py-1 pr-6 pl-0 font-mono text-xs uppercase tracking-wider text-canvas-ink/80 transition-colors hover:border-canvas-ink/70 hover:text-canvas-ink focus-visible:outline-none disabled:opacity-50"
        value={activeLocale}
        disabled={isPending}
        onChange={(event) => {
          const nextLocale = event.target.value as typeof activeLocale;
          // Re-selecting the active locale would navigate for nothing.
          if (nextLocale === activeLocale) return;
          startTransition(() => {
            router.replace(pathname, {locale: nextLocale});
          });
        }}
      >
        {routing.locales.map((locale) => (
          <option key={locale} value={locale} className="bg-paper text-ink">
            {t("locale", {locale})}
          </option>
        ))}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        className="pointer-events-none absolute right-0 h-3.5 w-3.5 text-canvas-ink/70"
      >
        <path
          d="M6 8l4 4 4-4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </label>
  );
}
