"use client";

import {useState} from "react";
import {useLocale, useTranslations} from "next-intl";
import {MAGIC_LINK_TTL_MINUTES} from "@/lib/auth-links";
import type {LetterAnalysis} from "@/lib/letter-analysis";
import {storePendingLetter} from "@/lib/pending-letter";

type State =
  | {name: "offer"}
  | {name: "sending"}
  | {name: "sent"; email: string}
  | {
      name: "error";
      key:
        | "badEmail"
        | "emailRateLimited"
        | "rateLimited"
        | "sendFailed"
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
}: {
  analysis: LetterAnalysis;
  letterTypeKey: string | null;
}) {
  const t = useTranslations("Auth");
  const tError = useTranslations("AuthError");
  const locale = useLocale();
  const [state, setState] = useState<State>({name: "offer"});
  const [email, setEmail] = useState("");

  if (state.name === "dismissed") return null;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setState({name: "sending"});

    // Stored before the link is sent: the reader leaves this page to open
    // their email, and the analysis only exists in memory until then.
    storePendingLetter({analysis, letterTypeKey, locale});

    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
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
          ? "badEmail"
          : failure.code === "email_rate_limited"
            ? "emailRateLimited"
            : failure.code === "rate_limited"
              ? "rateLimited"
            : failure.code === "send_failed"
              ? "sendFailed"
              : "generic";
      setState({name: "error", key});
    } catch {
      setState({name: "error", key: "generic"});
    }
  }

  if (state.name === "sent") {
    return (
      <section
        role="status"
        className="sheet rounded-sm p-6"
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
    <section className="sheet rounded-sm p-6">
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
            className="border-2 border-ink bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp disabled:opacity-50"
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
