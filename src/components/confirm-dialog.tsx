"use client";

import {useEffect, useId, useRef, useState} from "react";
import {useTranslations} from "next-intl";

/**
 * A confirmation dialog for destructive actions.
 *
 * Built on the native `<dialog>` element rather than a div with
 * `role="dialog"`, because `showModal()` already gives focus trapping, Esc to
 * dismiss, inertness of the page behind it and top-layer stacking. Hand-rolling
 * those is where accessible modals usually go wrong.
 *
 * `requireWord` adds a type-to-confirm field. Reserved for actions whose blast
 * radius is wider than the thing being clicked - deleting one letter is a
 * click, deleting every letter is typed.
 */
type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  error?: string | null;
  requireWord?: string;
};

/**
 * Mounts the panel only while open, so the type-to-confirm field starts empty
 * every time without an effect resetting it - React disallows setting state
 * synchronously during an effect, and a stale confirmed word would be worse
 * than either.
 */
export default function ConfirmDialog(props: ConfirmDialogProps) {
  if (!props.open) return null;
  return <ConfirmDialogPanel {...props} />;
}

function ConfirmDialogPanel({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
  busy = false,
  error,
  requireWord,
}: ConfirmDialogProps) {
  const t = useTranslations("Dialog");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [typed, setTyped] = useState("");
  const titleId = useId();
  const bodyId = useId();

  const armed =
    !requireWord || typed.trim().toUpperCase() === requireWord.toUpperCase();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Guarded: happy-dom and older browsers may not implement showModal.
    if (typeof dialog.showModal === "function" && !dialog.open) {
      dialog.showModal();
    }

    // The safe choice takes focus, so Enter cannot delete anything.
    cancelRef.current?.focus();
  }, []);

  // Keep the page behind from scrolling under the dialog.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      // Esc fires `cancel`; swallow it mid-delete so a half-finished request
      // cannot leave the reader looking at a stale page.
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        // A click landing on the dialog itself is the backdrop; anything inside
        // the panel stops at the panel.
        if (event.target === dialogRef.current && !busy) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-black/10 bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/50 dark:border-white/15"
    >
      <div className="p-6">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p id={bodyId} className="mt-3 text-sm/relaxed opacity-75">
          {body}
        </p>

        {requireWord ? (
          <label className="mt-5 flex flex-col gap-1.5">
            <span className="text-xs font-medium opacity-60">
              {t("typeToConfirm", {word: requireWord})}
            </span>
            <input
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              disabled={busy}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="rounded-xl border border-black/15 bg-transparent px-4 py-2.5 text-sm tracking-wide focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none dark:border-white/20"
            />
          </label>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-500/40 px-4 py-3 text-sm text-red-700 dark:text-red-400"
          >
            {error}
          </p>
        ) : null}

        {/* Cancel first in the DOM so it is the first thing reached by keyboard
            and by a screen reader, and visually trailing on wider screens. */}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-full border border-black/15 px-5 py-2.5 text-sm font-medium transition-colors hover:border-black/30 disabled:opacity-50 dark:border-white/20 dark:hover:border-white/35"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || !armed}
            className="rounded-full bg-red-700 px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {busy ? t("working") : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
