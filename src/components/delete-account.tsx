"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";

export default function DeleteAccount() {
  const t = useTranslations("Account");
  const tError = useTranslations("AuthError");
  const router = useRouter();
  const locale = useLocale();

  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [done, setDone] = useState(false);

  const confirmWord = t("deleteWord");
  const armed = typed.trim().toUpperCase() === confirmWord.toUpperCase();

  async function remove() {
    setBusy(true);
    setError(false);

    try {
      const response = await fetch("/api/account", {method: "DELETE"});

      if (!response.ok) {
        setError(true);
        return;
      }

      setDone(true);
      router.push(`/${locale}`);
      // The account no longer exists, so every server render cached for it is
      // stale; refresh discards them.
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <p role="status" className="text-sm">
        {t("deleted")}
      </p>
    );
  }

  return (
    <section className="rounded-2xl border-2 border-red-500/40 p-6">
      <h2 className="text-base font-semibold">{t("deleteTitle")}</h2>
      <p className="mt-2 text-sm/relaxed opacity-80">{t("deleteWarning")}</p>

      {/* Typing the word, not just a click: this deletes every letter they
          saved and there is no copy to restore from. */}
      <label className="mt-5 flex flex-col gap-1.5">
        <span className="text-xs font-medium opacity-60">
          {t("deleteConfirm")}
        </span>
        <input
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
          className="max-w-50 rounded-xl border border-black/10 bg-transparent px-4 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none dark:border-white/15"
        />
      </label>

      <button
        type="button"
        onClick={remove}
        disabled={!armed || busy}
        className="mt-4 rounded-full bg-red-700 px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-85 disabled:opacity-40"
      >
        {busy ? t("deleting") : t("delete")}
      </button>

      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">
          {tError("generic")}
        </p>
      ) : null}
    </section>
  );
}
