"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";

export default function DeleteLetterButton({letterId}: {letterId: string}) {
  const t = useTranslations("Detail");
  const tError = useTranslations("AuthError");
  const router = useRouter();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function remove() {
    // Irreversible, so it asks - once, plainly.
    if (!window.confirm(t("deleteConfirm"))) return;

    setBusy(true);
    setError(false);

    try {
      const response = await fetch(`/api/letters/${letterId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        setError(true);
        return;
      }

      router.replace(`/${locale}/letters`);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        className="text-sm text-red-700 underline underline-offset-4 hover:opacity-80 disabled:opacity-50 dark:text-red-400"
      >
        {busy ? t("deleting") : t("delete")}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {tError("generic")}
        </p>
      ) : null}
    </div>
  );
}
