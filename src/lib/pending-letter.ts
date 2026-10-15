import type {LetterAnalysis} from "@/lib/letter-analysis";

const KEY = "explain.pendingLetter";

export type PendingLetter = {
  analysis: LetterAnalysis;
  letterTypeKey: string | null;
  locale: string;
  storedAt: number;
};

/**
 * Holds the just-analysed letter across the magic-link round trip.
 *
 * The reader leaves the page to open an email, so the result has to survive
 * that. `localStorage` rather than `sessionStorage` because the link often
 * opens a new tab. It does *not* survive opening the link on a different
 * device, which is a real limitation: the archive will simply be empty and
 * they can re-upload.
 */
export function storePendingLetter(pending: Omit<PendingLetter, "storedAt">) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({...pending, storedAt: Date.now()}),
    );
  } catch {
    // Private browsing, or storage disabled. Saving just won't resume.
  }
}

/** Reads the pending letter, discarding anything older than a day. */
export function readPendingLetter(): PendingLetter | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as PendingLetter;
    const age = Date.now() - (parsed.storedAt ?? 0);

    if (age > 24 * 60 * 60 * 1000) {
      clearPendingLetter();
      return null;
    }

    return parsed.analysis ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingLetter() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to do */
  }
}
