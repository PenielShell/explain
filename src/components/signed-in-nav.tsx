"use client";

import {useTranslations} from "next-intl";
import SignOutButton from "@/components/sign-out-button";
import {Link, usePathname} from "@/i18n/navigation";

/**
 * The links in the signed-in bar, with the current page marked.
 *
 * A client component only because it needs the current path. `usePathname`
 * from the app's own navigation wrapper returns the path without the locale
 * prefix, so one comparison works in every language.
 */
export default function SignedInNav() {
  const t = useTranslations("Auth");
  const tAccount = useTranslations("Account");
  const pathname = usePathname();

  const links = [
    {href: "/letters", label: t("viewArchive")},
    {href: "/account", label: tAccount("title")},
  ] as const;

  return (
    <>
      {links.map((link) => {
        // `/letters` also covers a single letter at `/letters/<id>`, so a
        // reader reading one still sees which section they are in. `/account`
        // has no children, and a prefix test would otherwise make
        // `/letters/new` light up "my letters" too - which it should, since
        // that is where explaining a letter lives.
        const active =
          pathname === link.href || pathname.startsWith(`${link.href}/`);

        return (
          <Link
            key={link.href}
            href={link.href}
            // Read by screen readers, which otherwise get no hint from colour.
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink underline decoration-stamp decoration-2 underline-offset-4"
                : "font-mono text-[0.65rem] uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 transition-colors hover:text-canvas-ink"
            }
          >
            {link.label}
          </Link>
        );
      })}

      <SignOutButton />
    </>
  );
}
