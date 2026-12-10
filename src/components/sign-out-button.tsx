"use client";

import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";

export default function SignOutButton() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const locale = useLocale();

  async function signOut() {
    await fetch("/api/auth/sign-out", {method: "POST"});

    router.push(`/${locale}`);
    // The session is gone, so every server render cached for it is stale.
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      className="font-mono text-xs uppercase tracking-wider text-canvas-ink/70 underline decoration-dotted underline-offset-4 hover:text-canvas-ink"
    >
      {t("signOut")}
    </button>
  );
}
