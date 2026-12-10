"use client";

import {useState} from "react";
import {useRouter} from "next/navigation";
import {useLocale, useTranslations} from "next-intl";
import {MAGIC_LINK_TTL_MINUTES} from "@/lib/auth-links";
import type {LetterAnalysis} from "@/lib/letter-analysis";
import {Link} from "@/i18n/navigation";
import {
  clearPendingLetter,
  readPendingLetter,
  storePendingLetter,
} from "@/lib/pending-letter";

type State =
  | {name: "offer"}
  | {name: "saving"}
  | {name: "saved"}
  | {name: "sending"}
  | {name: "sent"; email: string}
  | {
      name: "error";
      key:
        | "badEmail"
        | "emailRateLimited"
        | "rateLimited"
        | "sendFailed"
        | "saveFailed"
        | "sessionExpired"
        | "generic";
    }
  | {name: "dismissed"};

/**
 * Offered right after the first result, when the reader can see what they'd be
 * saving - rather than asking them to sign up before they know if this is any
 * use.
 */
export default function SaveLetter({
  analysis,
  letterTypeKey,
  signedIn,
}: {
  analysis: LetterAnalysis;
  letterTypeKey: string | null;
  /**
   * Whether the reader already has a session. Without it this asked a
   * signed-in reader for their email address and sent them another sign-in
   * link - so the letter was never saved, and they were told to go and
   * authenticate when they already had.
   */
  signedIn?: boolean;
}) {
  const t = useTranslations("Auth");
  const tError = useTranslations("AuthError");
  const locale = useLocale();
  const [state, setState] = useState<State>({name: "offer"});
  /**
   * Set when the server says the session is gone. `signedIn` is a prop fixed
   * at render, so without this the component would go on offering a direct
   * save that can only ever fail.
   */
  const [sessionLost, setSessionLost] = useState(false);
  const [email, setEmail] = useState("");
  const router = useRouter();

  if (state.name === "dismissed") return null;

  /** Signed in: no email, no link, just write it to their archive. */
  async function saveNow() {
    setState({name: "saving"});

    try {
      const response = await fetch("/api/letters", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({analysis, letterTypeKey, language: locale}),
      });

      if (response.status === 401) {
        // A session can expire, or be signed out in another tab, between
        // this page rendering and this click. Retrying cannot succeed, so
        // hand the reader the sign-in form instead of a button that cannot
        // work.
        //
        // Deliberately does *not* store the letter here. The slot holds one
        // letter, and ClaimPendingLetter may be keeping an earlier one for
        // retry; writing on a 401 would destroy it before the reader has
        // chosen to do anything. The sign-in form below stores the letter
        // when they actually submit it, which is the point at which
        // replacing what is in the slot is their decision.
        setSessionLost(true);
        setState({name: "error", key: "sessionExpired"});
        return;
      }

      if (!response.ok) {
        setState({name: "error", key: "saveFailed"});
        return;
      }

      // Only when the pending slot holds *this* letter. It is a single slot,
      // written solely by the signed-out flow below, and ClaimPendingLetter
      // deliberately leaves a letter in it when the save fails so it can be
      // retried. Clearing unconditionally threw that away: save one letter
      // while signed out, let the claim fail, then save a different letter
      // directly, and the first was gone for good.
      const pending = readPendingLetter();
      if (
        pending &&
        JSON.stringify(pending.analysis) === JSON.stringify(analysis)
      ) {
        clearPendingLetter();
      }
      setState({name: "saved"});
      // The archive is server-rendered, so it has to be told this exists.
      router.refresh();
    } catch {
      setState({name: "error", key: "saveFailed"});
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setState({name: "sending"});

    // Stored before the link is sent: the reader leaves this page to open
    // their email, and the analysis only exists in memory until then.
    storePendingLetter({analysis, letterTypeKey, locale});

    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({email, locale, next: "/letters"}),
      });

      if (response.ok) {
        setState({name: "sent", email});
        return;
      }

      const failure = (await response.json().catch(() => ({}))) as {
        code?: string;
      };
      const key =
        failure.code === "bad_email"
          ?"badEmail"
          : failure.code === "email_rate_limited"
            ?"emailRateLimited"
            : failure.code === "rate_limited"
              ?"rateLimited"
            : failure.code === "send_failed"
              ?"sendFailed"
              :"generic";
      setState({name: "error", key});
    } catch {
      setState({name: "error", key: "generic"});
    }
  }

  if (state.name === "saved") {
    return (
      <section role="status" className="sheet p-6">
        <h2 className="text-base font-semibold">{t("savedTitle")}</h2>
        <p className="mt-2 text-base/relaxed text-ink-soft">
          {t("savedDetail")}
        </p>
        <Link
          href="/letters"
          className="press mt-4 inline-block bg-ink px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-paper hover:bg-stamp"
        >
          {t("viewArchive")}
        </Link>
      </section>
    );
  }

  if (signedIn && !sessionLost) {
    return (
      <section className="sheet p-6">
        <h2 className="text-base font-semibold">{t("saveTitle")}</h2>
        <p className="mt-2 text-base/relaxed text-ink-soft">
          {t("savePromptSignedIn")}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={saveNow}
            disabled={state.name === "saving"}
            className="press bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-paper hover:bg-stamp disabled:opacity-50"
          >
            {state.name === "saving" ? t("saving") : t("saveCta")}
          </button>
          <button
            type="button"
            onClick={() => setState({name: "dismissed"})}
            className="font-mono text-xs uppercase tracking-wider text-ink-faint underline decoration-dotted underline-offset-4 hover:text-stamp"
          >
            {t("notNow")}
          </button>
        </div>

        {state.name === "error" ? (
          <p role="alert" className="mt-3 text-base text-stamp">
            {tError(state.key)}
          </p>
        ) : null}
      </section>
    );
  }

  if (state.name === "sent") {
    return (
      <section
        role="status"
        className="sheet p-6"
      >
        <h2 className="text-base font-semibold">{t("sent")}</h2>
        <p className="mt-2 text-base/relaxed text-ink-soft">
          {t("sentDetail", {
            email: state.email,
            minutes: MAGIC_LINK_TTL_MINUTES,
          })}
        </p>
      </section>
    );
  }

  return (
    <section className="sheet p-6">
      <h2 className="text-base font-semibold">{t("saveTitle")}</h2>
      <p className="mt-2 text-base/relaxed text-ink-soft">{t("savePrompt")}</p>

      <form onSubmit={send} className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="letterhead text-[0.7rem]">
            {t("emailLabel")}
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("emailPlaceholder")}
            autoComplete="email"
            className="border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={state.name === "sending"}
            className="bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:bg-stamp disabled:opacity-50"
          >
            {state.name === "sending" ? t("sending") : t("sendLink")}
          </button>
          <button
            type="button"
            onClick={() => setState({name: "dismissed"})}
            className="font-mono text-xs uppercase tracking-wider text-ink-faint underline decoration-dotted underline-offset-4 hover:text-stamp"
          >
            {t("notNow")}
          </button>
        </div>

        {state.name === "error" ? (
          <p role="alert" className="text-base text-stamp">
            {tError(state.key)}
          </p>
        ) : null}
      </form>
    </section>
  );
}
