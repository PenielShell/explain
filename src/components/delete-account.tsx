"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";
import ConfirmDialog from "./confirm-dialog";

export default function DeleteAccount() {
  const t = useTranslations("Account");
  const tError = useTranslations("AuthError");
  const router = useRouter();
  const locale = useLocale();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function remove() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/account", {method: "DELETE"});

      if (!response.ok) {
        setError(tError("generic"));
        return;
      }

      setDone(true);
      setOpen(false);
      router.push(`/${locale}`);
      // The account no longer exists, so every server render cached for it is
      // stale; refresh discards them.
      router.refresh();
    } catch {
      setError(tError("generic"));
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
    <section className="sheet rounded-sm border-2 border-stamp/40 p-6">
      <h2 className="text-base font-semibold">{t("deleteTitle")}</h2>
      <p className="mt-2 text-base/relaxed text-ink-soft">{t("deleteWarning")}</p>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-5 border-2 border-stamp bg-stamp px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-paper transition-opacity hover:opacity-90"
      >
        {t("delete")}
      </button>

      {/* Type-to-confirm here, not on the single-letter delete: this one takes
          every letter the reader has saved with it. */}
      <ConfirmDialog
        open={open}
        title={t("deleteDialogTitle")}
        body={t("deleteWarning")}
        confirmLabel={t("delete")}
        requireWord={t("deleteWord")}
        busy={busy}
        error={error}
        onConfirm={remove}
        onCancel={() => {
          setOpen(false);
          setError(null);
        }}
      />
    </section>
  );
}
