/**
 * How long a sign-in link stays usable.
 *
 * Two things enforce this, deliberately:
 *
 * 1. Supabase, which is the real security boundary. Its `otp_expiry` is the
 *    only thing that actually stops an old code being exchanged, and it is set
 *    outside this repository - `supabase/config.toml` for the local stack,
 *    Authentication → Providers → Email → "Email OTP Expiration" for the
 *    hosted project. Both are in seconds.
 *
 * 2. This app, which stamps each link with the time it was sent and refuses a
 *    stale one before even calling Supabase. That is what makes an expired
 *    link say so, in plain language, instead of failing with Supabase's
 *    "Email link is invalid or has expired" - a message that cannot tell the
 *    reader which of those two things went wrong.
 *
 * The second is a courtesy, not a lock: the timestamp travels in the URL, so
 * someone could edit their own link to get past it. They would then hit
 * Supabase's expiry instead, which is the point - the check exists to give an
 * honest answer quickly, not to be the thing holding the door shut.
 *
 * Keep this and the Supabase setting in step. If this is the shorter of the
 * two, readers get a clear message; if it is longer, they get Supabase's
 * vaguer one, which still lands on the same page.
 */
export const MAGIC_LINK_TTL_MINUTES = 15;

/** The query parameter carrying when the link was sent, in epoch ms. */
export const SENT_AT_PARAM = "t";

/**
 * True when a link sent at `sentAt` is past its window.
 *
 * An unparseable or missing stamp is treated as still valid: an old link that
 * predates this check, or one Supabase rebuilt without the parameter, should
 * fall through to Supabase's own verdict rather than be rejected here.
 */
export function isLinkExpired(
  sentAt: string | null,
  now: number = Date.now(),
): boolean {
  if (!sentAt) return false;

  const sent = Number(sentAt);
  if (!Number.isFinite(sent) || sent <= 0) return false;

  // A stamp in the future means a clock disagreement, not an expiry.
  if (sent > now) return false;

  return now - sent > MAGIC_LINK_TTL_MINUTES * 60 * 1000;
}
