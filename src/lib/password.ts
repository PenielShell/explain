/**
 * What counts as an acceptable password.
 *
 * Checked in the browser so the reader hears about a problem before waiting on
 * a request, and again on the server, because the browser check is a courtesy
 * that anyone can skip.
 *
 * Supabase can also enforce a minimum and a character mix of its own
 * (Authentication → Policies). Nothing here contradicts that: if Supabase is
 * set stricter, it rejects what this lets through and the reader is told.
 */

/** Short enough to be typed, long enough to be worth having. */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * bcrypt only reads the first 72 bytes, and Supabase hashes with bcrypt. A
 * longer password is not stronger - it is silently truncated - so it is
 * refused rather than quietly accepted as something it is not.
 *
 * Measured in bytes, not characters: "ü" is two bytes, and an emoji four.
 */
export const MAX_PASSWORD_BYTES = 72;

export type PasswordProblem = "tooShort" | "tooLong" | "tooCommon";

/**
 * The handful of passwords that get tried first in any credential-stuffing
 * attempt. Not a dictionary - a dictionary belongs on the server, and Supabase
 * can check one - just the ones common enough that letting them through would
 * be negligent.
 */
const TOO_COMMON = new Set([
  "password",
  "passwort",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "1234567890",
  "qwertyui",
  "qwertz123",
  "11111111",
  "iloveyou",
  "letmein1",
  "admin123",
  "geheim123",
]);

/** The problem with a password, or null when there is none. */
export function checkPassword(password: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD_LENGTH) return "tooShort";

  // TextEncoder rather than .length, so a password of accented characters is
  // measured the way bcrypt will measure it.
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return "tooLong";
  }

  if (TOO_COMMON.has(password.toLowerCase())) return "tooCommon";

  return null;
}

/**
 * Deliberately loose: real addresses are stranger than most patterns allow,
 * and for sign-up the confirmation email is the real check - it only arrives
 * if the mailbox does. Matches the magic-link route so the two cannot disagree
 * about what an address is.
 */
export function looksLikeEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}
