"use client";

import {useEffect, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {useTranslations} from "next-intl";
import {clearPendingLetter, readPendingLetter} from "@/lib/pending-letter";

/**
 * Finishes the save the reader started before signing in.
 *
 * They uploaded a letter, asked for a link, and left to open their email. The
 * analysis has been sitting in local storage since; now that they are back and
 * authenticated, it gets written to their archive.
 */
export default function ClaimPendingLetter() {
  const t = useTranslations("Auth");
  const tError = useTranslations("AuthError");
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  // React may mount an effect twice in development; one letter, one save.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    const pending = readPendingLetter();
    if (!pending) return;

    started.current = true;

    (async () => {
      // Inside the async function rather than the effect body: React's rules
      // disallow setting state synchronously during an effect.
      setState("saving");
      try {
        const response = await fetch("/api/letters", {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({
            analysis: pending.analysis,
            letterTypeKey: pending.letterTypeKey,
            language: pending.locale,
          }),
        });

        if (!response.ok) {
          setState("error");
          return;
        }

        // Cleared only on success, so a transient failure can be retried by
        // reloading rather than losing the letter.
        clearPendingLetter();
        setState("saved");
        router.refresh();
      } catch {
        setState("error");
      }
    })();
  }, [router]);

  if (state === "idle") return null;

  if (state === "error") {
    return (
      <p
        role="alert"
        className="sheet rounded-sm border-2 border-stamp/50 p-4 text-sm text-ink"
      >
        {tError("saveFailed")}
      </p>
    );
  }

  return (
    <p
      role="status"
      className="sheet rounded-sm p-4 text-sm text-ink"
    >
      {state === "saving" ? t("saving") : `${t("savedTitle")} — ${t("savedDetail")}`}
    </p>
  );
}
