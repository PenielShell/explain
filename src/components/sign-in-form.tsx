"use client";

import {useState} from "react";
import {useLocale, useTranslations} from "next-intl";
import {MAGIC_LINK_TTL_MINUTES} from "@/lib/auth-links";

export default function SignInForm({
  next,
  linkProblem,
}: {
  next: string;
  linkProblem?: "link" | "browser";
}) {
  const t = useTranslations("Auth");
  const tError = useTranslations("AuthError");
  const locale = useLocale();

  const [email, setEmail] = useState("");
  const [state, setState] = useState<
    | {name: "idle"}
    | {name: "sending"}
    | {name: "sent"}
    | {
        name: "error";
        key:
          | "badEmail"
          | "emailRateLimited"
          | "rateLimited"
          | "sendFailed"
          | "generic";
      }
  >({name: "idle"});

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setState({name: "sending"});

    try {
      const response = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({email, locale, next}),
      });

      if (response.ok) {
        setState({name: "sent"});
        return;
      }

      const failure = (await response.json().catch(() => ({}))) as {code?: string};
      setState({
        name: "error",
        key:
          failure.code === "bad_email"
            ? "badEmail"
            : failure.code === "email_rate_limited"
              ? "emailRateLimited"
              : failure.code === "rate_limited"
                ? "rateLimited"
              : failure.code === "send_failed"
                ? "sendFailed"
                : "generic",
      });
    } catch {
      setState({name: "error", key: "generic"});
    }
  }

  if (state.name === "sent") {
    return (
      <p
        role="status"
        className="rounded-xl border-2 border-black/10 p-5 text-sm/relaxed dark:border-white/15"
      >
        {t("sentDetail", {email, minutes: MAGIC_LINK_TTL_MINUTES})}
      </p>
    );
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      {linkProblem ? (
        <p role="alert" className="border-2 border-dashed border-stamp/45 p-4 text-sm">
          {tError(linkProblem === "browser" ? "otherBrowser" : "link")}
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="letterhead text-[0.7rem]">{t("emailLabel")}</span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t("emailPlaceholder")}
          className="border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
        />
      </label>

      <button
        type="submit"
        disabled={state.name === "sending"}
        className="self-start border-2 border-ink bg-ink px-6 py-3 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp disabled:opacity-50"
      >
        {state.name === "sending" ? t("sending") : t("sendLink")}
      </button>

      {state.name === "error" ? (
        <p role="alert" className="text-base text-stamp">
          {tError(state.key)}
        </p>
      ) : null}
    </form>
  );
}
