"use client";

import {useState} from "react";
import {useLocale, useTranslations} from "next-intl";

type Turn = {role: "user" | "assistant"; content: string; citations: string[]};

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function LetterChat({
  letterId,
  initialMessages,
}: {
  letterId: string;
  initialMessages: Turn[];
}) {
  const t = useTranslations("Detail");
  const tError = useTranslations("AuthError");
  const locale = useLocale();

  const [turns, setTurns] = useState<Turn[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [consulted, setConsulted] = useState<number | null>(null);

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    const asked = question.trim();
    if (!asked || busy) return;

    setBusy(true);
    setError(false);
    // Shown immediately; the answer follows.
    setTurns((current) => [...current, {role: "user", content: asked, citations: []}]);
    setQuestion("");

    try {
      const response = await fetch(`/api/letters/${letterId}/chat`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({question: asked, locale}),
      });

      if (!response.ok) {
        setError(true);
        return;
      }

      const data = (await response.json()) as {
        answer: string;
        answered: boolean;
        citations: string[];
        sourcesConsulted: number;
      };

      setConsulted(data.sourcesConsulted);
      setTurns((current) => [
        ...current,
        {
          role: "assistant",
          // An unanswerable question gets a plain statement, not a guess.
          content: data.answered ? data.answer : `${t("notAnswered")} ${data.answer}`,
          citations: data.citations,
        },
      ]);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sheet rounded-sm p-6">
      <h2 className="text-base font-semibold">{t("chatTitle")}</h2>
      <p className="mt-1.5 font-mono text-[0.65rem] text-ink-faint">{t("chatPrompt")}</p>

      {turns.length > 0 ? (
        <ul className="mt-5 flex flex-col gap-4">
          {turns.map((turn, index) => (
            <li
              key={index}
              className={turn.role === "user" ? "" : "border-l-2 border-black/10 pl-4 dark:border-white/15"}
            >
              <p
                className={`text-sm/relaxed whitespace-pre-line ${
                  turn.role === "user" ? "font-medium" : ""
                }`}
              >
                {turn.content}
              </p>
              {turn.citations.length > 0 ? (
                <ul className="mt-1.5 flex flex-wrap gap-x-3">
                  {turn.citations.map((url) => (
                    <li key={url} className="text-xs">
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline underline-offset-2 opacity-60 hover:opacity-100"
                      >
                        {hostOf(url)}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <form onSubmit={ask} className="mt-5 flex flex-col gap-3">
        <label>
          <span className="sr-only">{t("chatTitle")}</span>
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={t("chatPlaceholder")}
            maxLength={1000}
            className="w-full border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy || question.trim().length === 0}
            className="border-2 border-ink bg-ink px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp disabled:opacity-40"
          >
            {busy ? t("asking") : t("ask")}
          </button>
          {consulted !== null ? (
            <span className="font-mono text-[0.65rem] text-ink-faint">
              {t("sourcesConsulted", {count: consulted})}
            </span>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="text-base text-stamp">
            {tError("generic")}
          </p>
        ) : null}
      </form>
    </section>
  );
}
