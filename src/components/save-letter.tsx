"use client";

import {useState} from "react";
import {useLocale, useTranslations} from "next-intl";
import type {LetterAnalysis} from "@/lib/letter-analysis";
import {storePendingLetter} from "@/lib/pending-letter";

type State =
  | {name: "offer"}
  | {name: "sending"}
  | {name: "sent"; email: string}
  | {name: "error"; key: "badEmail" | "rateLimited" | "sendFailed" | "generic"}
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
        className="rounded-2xl border-2 border-black/10 p-6 dark:border-white/15"
      >
        <h2 className="text-base font-semibold">{t("sent")}</h2>
        <p className="mt-2 text-sm/relaxed opacity-70">
          {t("sentDetail", {email: state.email})}
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border-2 border-black/10 p-6 dark:border-white/15">
      <h2 className="text-base font-semibold">{t("saveTitle")}</h2>
      <p className="mt-2 text-sm/relaxed opacity-70">{t("savePrompt")}</p>

      <form onSubmit={send} className="mt-4 flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium opacity-60">
            {t("emailLabel")}
          </span>
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t("emailPlaceholder")}
            autoComplete="email"
            className="rounded-xl border border-black/10 bg-transparent px-4 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none dark:border-white/15"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={state.name === "sending"}
            className="rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-50"
          >
            {state.name === "sending" ? t("sending") : t("sendLink")}
          </button>
          <button
            type="button"
            onClick={() => setState({name: "dismissed"})}
            className="text-sm underline underline-offset-4 opacity-60 hover:opacity-100"
          >
            {t("notNow")}
          </button>
        </div>

        {state.name === "error" ? (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {tError(state.key)}
          </p>
        ) : null}
      </form>
    </section>
  );
}
