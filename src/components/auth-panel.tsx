"use client";

import {useState} from "react";
import {useTranslations} from "next-intl";
import PasswordForm from "./password-form";
import SignInForm from "./sign-in-form";

type Method = "password" | "link";

/**
 * The two ways in, one at a time.
 *
 * Both are shown as a choice rather than one being buried, because they suit
 * different readers: a password for anyone who comes back often enough to have
 * saved one, a link for anyone who would rather not have another password and
 * for whoever has forgotten theirs. The link also happens to be the way back
 * in when a password is lost, since there is no reset flow yet.
 */
export default function AuthPanel({
  next,
  linkProblem,
  startInSignUp,
}: {
  next: string;
  linkProblem?: "link" | "browser";
  startInSignUp?: boolean;
}) {
  const t = useTranslations("Password");

  // A reader sent here by a failed link is here because of a link, so that is
  // the method to start on - unless they came to open an account, which is a
  // password by definition.
  const [method, setMethod] = useState<Method>(
    linkProblem && !startInSignUp ? "link" : "password",
  );

  return (
    <div className="flex flex-col gap-6">
      <div
        role="group"
        aria-label={t("methodLabel")}
        className="flex flex-wrap gap-3"
      >
        {(["password", "link"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={method === option}
            onClick={() => setMethod(option)}
            className={
              method === option
                ? "border-2 border-ink bg-ink px-4 py-2 font-mono text-[0.7rem] uppercase tracking-wider text-paper"
                : "border-2 border-ink-faint/40 px-4 py-2 font-mono text-[0.7rem] uppercase tracking-wider text-ink-soft transition-colors hover:border-ink hover:text-ink"
            }
          >
            {t(option === "password" ? "methodPassword" : "methodLink")}
          </button>
        ))}
      </div>

      {method === "password" ? (
        <PasswordForm next={next} startInSignUp={startInSignUp} />
      ) : (
        <SignInForm next={next} linkProblem={linkProblem} />
      )}
    </div>
  );
}
