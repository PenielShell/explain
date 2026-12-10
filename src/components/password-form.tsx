"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";
import {MIN_PASSWORD_LENGTH, checkPassword} from "@/lib/password";

type Mode ="signIn" |"signUp";

type ErrorKey =
  | "invalidCredentials"
  | "emailNotConfirmed"
  | "rateLimited"
  | "passwordTooShort"
  | "passwordTooLong"
  | "passwordTooCommon"
  | "passwordRejected"
  | "signUpFailed"
  | "noAuth"
  | "generic";

/**
 * Signing in, or opening an account, with an email address and a password.
 *
 * Kept apart from the magic-link form rather than folded into it: the two
 * share only the email field, and the states they can be in have nothing in
 * common - one ends by telling you to go and read your email, the other by
 * navigating.
 */
export default function PasswordForm({
  next,
  startInSignUp,
}: {
  next: string;
  startInSignUp?: boolean;
}) {
  const t = useTranslations("Password");
  const tError = useTranslations("AuthError");
  const locale = useLocale();
  const router = useRouter();

  const [mode, setMode] = useState<Mode>(startInSignUp ?"signUp" :"signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [state, setState] = useState<
    | {name: "idle"}
    | {name: "working"}
    | {name: "confirm"}
    | {name: "error"; key: ErrorKey}
  >({name: "idle"});

  function switchTo(next: Mode) {
    setMode(next);
    // A failure from the other mode says nothing about this one.
    setState({name: "idle"});
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    // Only when opening an account. Checking a password being used to sign in
    // would lock out anyone whose existing password predates these rules.
    if (mode === "signUp") {
      const problem = checkPassword(password);
      if (problem) {
        setState({
          name: "error",
          key: `password${problem[0].toUpperCase()}${problem.slice(1)}` as ErrorKey,
        });
        return;
      }
    }

    setState({name: "working"});

    try {
      const response = await fetch(
        mode === "signUp" ?"/api/auth/sign-up" :"/api/auth/sign-in",
        {
          method: "POST",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify({email, password, locale, next}),
        },
      );

      const body = (await response.json().catch(() => ({}))) as {
        signedIn?: boolean;
        confirmationSent?: boolean;
        next?: string;
        code?: string;
      };

      if (response.ok && body.signedIn) {
        // refresh() so the server re-renders with the new session before the
        // archive is requested; without it the page can arrive signed out.
        router.refresh();
        router.push(`/${locale}${body.next ?? next}`);
        return;
      }

      if (response.ok && body.confirmationSent) {
        setState({name: "confirm"});
        return;
      }

      setState({name: "error", key: mapCode(body.code)});
    } catch {
      setState({name: "error", key: "generic"});
    }
  }

  if (state.name  === "confirm") {
    return (
      <div
        role="status"
        className="border border-dashed border-ink-faint/40 p-5 text-sm/relaxed"
      >
        <p>{t("confirmSent", {email})}</p>

        {/* The message tells an existing account holder to go back and sign
            in, so there has to be something to go back with. Changing state
            pushes no history entry, so the browser's own Back button leaves
            the page entirely. */}
        <button
          type="button"
          onClick={() => switchTo("signIn")}
          className="press mt-4 border border-paper-edge px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-ink hover:border-ink"
        >
          {t("signIn")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Sign in or open an account: the same two fields either way, so this
          switches the labels rather than the form. */}
      <div
        role="group"
        aria-label={t("modeLabel")}
        className="flex gap-5 border-b border-ink-faint/25 pb-3"
      >
        {(["signIn","signUp"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => switchTo(option)}
            className={
              mode === option
                ?"font-mono text-xs uppercase tracking-wider text-ink underline decoration-stamp decoration-2 underline-offset-4"
                :"font-mono text-xs uppercase tracking-wider text-ink-faint transition-colors hover:text-ink"
            }
          >
            {t(option)}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="letterhead text-[0.7rem]">{t("emailLabel")}</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="letterhead text-[0.7rem]">{t("passwordLabel")}</span>
          <input
            type={reveal ?"text" :"password"}
            required
            // Deliberately no minLength: native validation would block submit
            // and show the browser's own tooltip, so the reader would get our
            // translated message for a guessable password and the browser's
            // for a short one. checkPassword covers both, in one voice.
            // Tells a password manager whether to offer a saved password or to
            // generate one, which it cannot work out from the markup alone.
            autoComplete={
              mode === "signUp" ?"new-password" :"current-password"
            }
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setReveal((shown) => !shown)}
            aria-pressed={reveal}
            className="font-mono text-[0.7rem] uppercase tracking-wider text-ink-faint underline decoration-dotted underline-offset-4 transition-colors hover:text-stamp"
          >
            {reveal ? t("hidePassword") : t("showPassword")}
          </button>

          {mode === "signUp" ? (
            <p className="font-mono text-[0.65rem] text-ink-faint">
              {t("passwordHint", {count: MIN_PASSWORD_LENGTH})}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={state.name === "working"}
          className="press self-start bg-ink px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-paper hover:bg-stamp disabled:opacity-50"
        >
          {state.name === "working"
            ? t("working")
            : mode === "signUp"
              ? t("createAccount")
              : t("signInAction")}
        </button>

        {state.name === "error" ? (
          <p role="alert" className="text-base text-stamp">
            {tError(state.key)}
          </p>
        ) : null}
      </form>
    </div>
  );
}

/** Maps a server error code onto an `AuthError` message key. */
function mapCode(code: string | undefined): ErrorKey {
  switch (code) {
    case "invalid_credentials":
      return "invalidCredentials";
    case "email_not_confirmed":
      return "emailNotConfirmed";
    case "rate_limited":
      return "rateLimited";
    case "password_tooShort":
      return "passwordTooShort";
    case "password_tooLong":
      return "passwordTooLong";
    case "password_tooCommon":
      return "passwordTooCommon";
    case "password_rejected":
      return "passwordRejected";
    case "sign_up_failed":
      return "signUpFailed";
    case "no_auth":
      return "noAuth";
    default:
      return "generic";
  }
}
