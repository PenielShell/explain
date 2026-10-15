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
        className="cursor-pointer appearance-none rounded-full border border-black/10 bg-transparent py-1.5 pr-8 pl-3 text-sm font-medium transition-colors hover:border-black/25 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none disabled:opacity-50 dark:border-white/15 dark:hover:border-white/30"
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
          <option key={locale} value={locale}>
            {t("locale", {locale})}
          </option>
        ))}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        className="pointer-events-none absolute right-2.5 h-4 w-4 opacity-60"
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
