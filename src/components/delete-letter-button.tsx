"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";
import ConfirmDialog from "./confirm-dialog";

export default function DeleteLetterButton({letterId}: {letterId: string}) {
  const t = useTranslations("Detail");
  const tError = useTranslations("AuthError");
  const router = useRouter();
  const locale = useLocale();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/letters/${letterId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        // Reported inside the dialog, so the reader is not left wondering
        // whether it worked.
        setError(tError("generic"));
        return;
      }

      router.replace(`/${locale}/letters`);
    } catch {
      setError(tError("generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="font-mono text-xs uppercase tracking-wider text-stamp-soft underline decoration-dotted underline-offset-4 transition-colors hover:text-canvas-ink"
      >
        {t("delete")}
      </button>

      <ConfirmDialog
        open={open}
        title={t("deleteTitle")}
        body={t("deleteBody")}
        confirmLabel={t("deleteCta")}
        busy={busy}
        error={error}
        onConfirm={remove}
        onCancel={() => {
          setOpen(false);
          setError(null);
        }}
      />
    </>
  );
}
