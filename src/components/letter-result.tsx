"use client";

import {useMemo, useState} from "react";
import {useFormatter, useTranslations} from "next-intl";
import type {LetterAnalysis, Urgency} from "@/lib/letter-analysis";

/**
 * The explanation, presented as a letter.
 *
 * The reader arrived holding a piece of paper they could not read. Handing the
 * answer back on a sheet of paper - letterhead, ruled lines, a stamped
 * deadline - keeps the two things visibly related, and makes the one thing
 * that matters most look like what it is: a date stamped on a document.
 */

/** Urgency is a rubber stamp. Colour carries no meaning on its own. */
const URGENCY_STAMP: Record<Urgency, string> = {
  none: "text-ink-faint",
  low: "text-ink-faint",
  medium: "text-stamp-soft",
  high: "text-stamp",
  critical: "text-stamp stamp-strong",
};

function daysBetween(from: Date, to: Date): number {
  const startOfDay = (date: Date) =>
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000);
}

/** Links are labelled by host: a reader recognises the authority, not a slug. */
function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function LetterResult({
  analysis,
  summaryOverride,
  onStartOver,
}: {
  analysis: LetterAnalysis;
  /** The streamed summary, used until the full result lands. */
  summaryOverride?: string;
  onStartOver?: () => void;
}) {
  const t = useTranslations("Result");
  const format = useFormatter();
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());

  const deadline = useMemo(() => {
    if (!analysis.deadline_date) return null;
    const parsed = new Date(`${analysis.deadline_date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return null;
    return {date: parsed, days: daysBetween(new Date(), parsed)};
  }, [analysis.deadline_date]);

  const summary = summaryOverride ?? analysis.summary;
  const urgent = deadline !== null && deadline.days <= 7;

  function toggle(index: number) {
    setDone((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <article className="sheet sheet-ruled settle rounded-sm px-6 py-8 sm:px-10 sm:py-12">
      {/* Letterhead: who wrote, what it is, what it refers to. */}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          {analysis.sender ? (
            <p className="letterhead text-sm/snug break-words">
              {analysis.sender}
            </p>
          ) : null}
          {analysis.letter_type ? (
            <p className="mt-1 text-xl/snug font-medium tracking-tight sm:text-2xl">
              {analysis.letter_type}
            </p>
          ) : null}
        </div>

        <span
          className={`stamp stamp-press shrink-0 text-[0.65rem] ${URGENCY_STAMP[analysis.urgency]}`}
        >
          {t("urgency", {level: analysis.urgency})}
        </span>
      </header>

      {analysis.amount_value !== null || analysis.reference_number ? (
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 font-mono text-xs">
          {analysis.reference_number ? (
            <div className="flex gap-2">
              <dt className="text-ink-faint uppercase">{t("referenceHeading")}</dt>
              <dd className="font-bold">{analysis.reference_number}</dd>
            </div>
          ) : null}
          {analysis.amount_value !== null ? (
            <div className="flex gap-2">
              <dt className="text-ink-faint uppercase">{t("amountHeading")}</dt>
              <dd className="font-bold">
                {analysis.amount_currency
                  ? format.number(analysis.amount_value, {
                      style: "currency",
                      currency: analysis.amount_currency,
                    })
                  : format.number(analysis.amount_value)}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <hr className="ink-rule mt-5" />

      {/* The body of the letter. */}
      <section className="mt-6">
        <h2 className="letterhead text-[0.7rem]">{t("summaryHeading")}</h2>
        <p className="mt-3 text-lg/[1.75rem] whitespace-pre-line sm:text-xl/[1.75rem]">
          {summary}
        </p>
      </section>

      {/* The deadline, stamped on. The loudest mark on the page by design -
          it is the one thing a reader must not miss. */}
      <section
        className={`mt-8 flex flex-col items-start gap-1 border-y-2 py-5 ${
          urgent ? "border-stamp/50" : "border-ink-faint/30"
        }`}
      >
        <h2 className="letterhead text-[0.7rem]">{t("deadlineHeading")}</h2>

        {deadline ? (
          <>
            <p
              className={`mt-1 font-mono text-2xl font-bold tracking-tight sm:text-3xl ${
                urgent ? "text-stamp" : ""
              }`}
            >
              {format.dateTime(deadline.date, {dateStyle: "long"})}
            </p>
            <p
              className={`font-mono text-xs uppercase tracking-wider ${
                deadline.days < 0
                  ? "text-stamp font-bold"
                  : urgent
                    ? "text-stamp"
                    : "text-ink-faint"
              }`}
            >
              {deadline.days < 0
                ? t("overdue", {days: Math.abs(deadline.days)})
                : t("daysLeft", {days: deadline.days})}
            </p>
            {analysis.deadline_description ? (
              <p className="mt-2 text-base/relaxed text-ink-soft">
                {analysis.deadline_description}
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-1 text-lg text-ink-faint italic">{t("noDeadline")}</p>
        )}
      </section>

      {/* Action checklist, ticked off by hand. */}
      {analysis.action_steps.length > 0 ? (
        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="letterhead text-[0.7rem]">{t("actionsHeading")}</h2>
            <p className="font-mono text-[0.65rem] text-ink-faint" aria-live="polite">
              {t("actionProgress", {
                done: done.size,
                total: analysis.action_steps.length,
              })}
            </p>
          </div>

          <ol className="mt-4 flex flex-col gap-4">
            {analysis.action_steps.map((step, index) => (
              <li key={index} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-0.5 font-mono text-sm text-ink-faint tabular-nums"
                >
                  {index + 1}.
                </span>

                <div className="min-w-0 flex-1">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1.5 size-3.5 shrink-0 accent-[var(--stamp)]"
                      checked={done.has(index)}
                      onChange={() => toggle(index)}
                    />
                    <span
                      className={`text-base/relaxed ${
                        done.has(index)
                          ? "text-ink-faint line-through decoration-stamp/60"
                          : ""
                      }`}
                    >
                      {step.step}
                    </span>
                  </label>

                  {/* Where this step comes from. A step with no official source
                      says so, rather than borrowing authority from its
                      neighbours. */}
                  {step.citations.length > 0 ? (
                    <ul className="mt-1.5 ml-6.5 flex flex-col gap-0.5">
                      {step.citations.map((url) => (
                        <li key={url} className="font-mono text-[0.65rem]">
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-ink-faint underline decoration-dotted underline-offset-2 hover:text-stamp"
                          >
                            {hostOf(url)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1.5 ml-6.5 font-mono text-[0.65rem] text-ink-faint/70 italic">
                      {t("stepUnsourced")}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* Risk flags, written in the margin. */}
      {analysis.risk_flags.length > 0 ? (
        <section className="mt-8 border-l-2 border-stamp/40 pl-4">
          <h2 className="letterhead text-[0.7rem]">{t("risksHeading")}</h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {analysis.risk_flags.map((flag) => (
              <li key={flag} className="text-base/relaxed text-ink-soft">
                {t("risk", {flag})}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Said plainly rather than left for the reader to infer from absent
          links: nothing official backs these steps. */}
      {!analysis.grounded ? (
        <section className="mt-8 border-2 border-dashed border-stamp/40 p-5">
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-stamp">
            {t("noSourcesTitle")}
          </h2>
          <p className="mt-2 text-base/relaxed text-ink-soft">
            {analysis.sources_note ?? t("noSourcesFallback")}
          </p>
        </section>
      ) : null}

      <hr className="ink-rule mt-10" />

      <footer className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-prose font-mono text-[0.65rem]/relaxed text-ink-faint">
          {t("disclaimer")}
        </p>
        {/* A signature, where one would be. */}
        <p aria-hidden="true" className="handwritten shrink-0 text-2xl opacity-60">
          Explain
        </p>
      </footer>

      {onStartOver ? (
        <button
          type="button"
          onClick={onStartOver}
          className="mt-8 border-b border-ink-faint/50 pb-0.5 font-mono text-xs uppercase tracking-wider text-ink-soft transition-colors hover:border-stamp hover:text-stamp"
        >
          {t("startOver")}
        </button>
      ) : null}
    </article>
  );
}
