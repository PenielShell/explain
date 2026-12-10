/**
 * What a failed sign-in callback should tell the reader.
 *
 * Supabase reports several quite different situations through one error
 * string, and the remedies are not the same, so guessing wrong sends someone
 * round a loop that cannot end.
 *
 *   expired  the link is past its life, already used, or the token_hash was
 *            rejected. Supabase says "Email link is invalid or has expired"
 *            for all of these.
 *   browser  the PKCE verifier cookie is absent. It is set in the browser
 *            that asked for the link, so this means the link was opened
 *            somewhere else - usually a mail app's in-app viewer. A fresh
 *            link fails identically until they change where they open it.
 *   link     anything else, including a verifier that is present but does
 *            not match. That one is NOT the browser case: the reader is in
 *            the right browser, holding a superseded link, which happens
 *            after requesting several. "Open it in that browser" would be
 *            useless advice; "request a new one" is the right answer.
 */
export type ConfirmFailure = "expired" | "browser" | "link";

export function classifyConfirmError(message: string): ConfirmFailure {
  if (/expired/i.test(message)) return "expired";

  // Deliberately narrow. Matching "verifier" alone also caught a mismatch,
  // which needs the opposite advice.
  if (/verifier[^.]*not found|not found[^.]*verifier/i.test(message)) {
    return "browser";
  }

  return "link";
}
