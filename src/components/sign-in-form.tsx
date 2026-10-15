"use client";

import {useState} from "react";
import {useLocale, useTranslations} from "next-intl";

export default function SignInForm({
  next,
  linkError,
}: {
  next: string;
  linkError?: boolean;
}) {
  const t = useTranslations("Auth");
  const tError = useTranslations("AuthError");
  const locale = useLocale();

  const [email, setEmail] = useState("");
  const [state, setState] = useState<
    | {name: "idle"}
    | {name: "sending"}
    | {name: "sent"}
    | {name: "error"; key: "badEmail" | "rateLimited" | "sendFailed" | "generic"}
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
        {t("sentDetail", {email})}
      </p>
    );
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      {linkError ? (
        <p role="alert" className="rounded-xl border-2 border-amber-500/50 p-4 text-sm">
          {tError("link")}
        </p>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium opacity-60">{t("emailLabel")}</span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={t("emailPlaceholder")}
          className="rounded-xl border border-black/10 bg-transparent px-4 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none dark:border-white/15"
        />
      </label>

      <button
        type="submit"
        disabled={state.name === "sending"}
        className="self-start rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-50"
      >
        {state.name === "sending" ? t("sending") : t("sendLink")}
      </button>

      {state.name === "error" ? (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {tError(state.key)}
        </p>
      ) : null}
    </form>
  );
}
