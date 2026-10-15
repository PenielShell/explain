"use client";

import {useMemo, useState} from "react";
import {useFormatter, useTranslations} from "next-intl";
import type {LetterAnalysis, Urgency} from "@/lib/letter-analysis";

// Urgency drives the one piece of colour on the page, so it has to carry
// meaning rather than decoration. Text is always paired with the colour.
const URGENCY_STYLES: Record<Urgency, string> = {
  none: "border-black/10 text-foreground/60 dark:border-white/15",
  low: "border-black/10 text-foreground/70 dark:border-white/15",
  medium: "border-amber-500/40 text-amber-700 dark:text-amber-400",
  high: "border-orange-500/50 text-orange-700 dark:text-orange-400",
  critical: "border-red-500/50 text-red-700 dark:text-red-400",
};

function daysBetween(from: Date, to: Date): number {
  const startOfDay = (date: Date) =>
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000);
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

  function toggle(index: number) {
    setDone((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Summary card */}
      <section className="rounded-2xl border border-black/10 p-6 dark:border-white/15">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {analysis.sender ? (
              <p className="truncate text-base font-semibold">{analysis.sender}</p>
            ) : null}
            {analysis.letter_type ? (
              <p className="mt-0.5 text-sm opacity-60">{analysis.letter_type}</p>
            ) : null}
          </div>
          <span
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
              URGENCY_STYLES[analysis.urgency]
            }`}
          >
            {t("urgency", {level: analysis.urgency})}
          </span>
        </div>

        <h2 className="mt-6 text-xs font-medium tracking-wide uppercase opacity-50">
          {t("summaryHeading")}
        </h2>
        <p className="mt-2 text-lg/relaxed whitespace-pre-line">{summary}</p>

        {analysis.amount_value !== null || analysis.reference_number ? (
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 border-t border-black/5 pt-5 text-sm dark:border-white/10">
            {analysis.amount_value !== null ? (
              <div>
                <dt className="opacity-50">{t("amountHeading")}</dt>
                <dd className="mt-0.5 font-medium">
                  {analysis.amount_currency
                    ? format.number(analysis.amount_value, {
                        style: "currency",
                        currency: analysis.amount_currency,
                      })
                    : format.number(analysis.amount_value)}
                </dd>
              </div>
            ) : null}
            {analysis.reference_number ? (
              <div>
                <dt className="opacity-50">{t("referenceHeading")}</dt>
                <dd className="mt-0.5 font-mono font-medium">
                  {analysis.reference_number}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </section>

      {/* Deadline, deliberately the loudest thing on the page */}
      <section
        className={`rounded-2xl border-2 p-6 ${
          deadline && deadline.days <= 7
            ? "border-red-500/50"
            : "border-black/10 dark:border-white/15"
        }`}
      >
        <h2 className="text-xs font-medium tracking-wide uppercase opacity-50">
          {t("deadlineHeading")}
        </h2>
        {deadline ? (
          <>
            <p className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {format.dateTime(deadline.date, {dateStyle: "long"})}
            </p>
            <p
              className={`mt-1 text-sm font-medium ${
                deadline.days < 0
                  ? "text-red-700 dark:text-red-400"
                  : deadline.days <= 7
                    ? "text-orange-700 dark:text-orange-400"
                    : "opacity-60"
              }`}
            >
              {deadline.days < 0
                ? t("overdue", {days: Math.abs(deadline.days)})
                : t("daysLeft", {days: deadline.days})}
            </p>
            {analysis.deadline_description ? (
              <p className="mt-3 text-sm opacity-70">
                {analysis.deadline_description}
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-2 text-lg opacity-60">{t("noDeadline")}</p>
        )}
      </section>

      {/* Action checklist */}
      {analysis.action_steps.length > 0 ? (
        <section className="rounded-2xl border border-black/10 p-6 dark:border-white/15">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xs font-medium tracking-wide uppercase opacity-50">
              {t("actionsHeading")}
            </h2>
            <p className="text-xs opacity-50" aria-live="polite">
              {t("actionProgress", {
                done: done.size,
                total: analysis.action_steps.length,
              })}
            </p>
          </div>
          <ul className="mt-4 flex flex-col gap-3">
            {analysis.action_steps.map((step, index) => (
              <li key={index}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0 cursor-pointer accent-current"
                    checked={done.has(index)}
                    onChange={() => toggle(index)}
                  />
                  <span
                    className={`text-sm/relaxed ${
                      done.has(index) ? "line-through opacity-50" : ""
                    }`}
                  >
                    {step}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Risk flags */}
      {analysis.risk_flags.length > 0 ? (
        <section className="rounded-2xl border border-black/10 p-6 dark:border-white/15">
          <h2 className="text-xs font-medium tracking-wide uppercase opacity-50">
            {t("risksHeading")}
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {analysis.risk_flags.map((flag) => (
              <li key={flag} className="flex gap-2">
                <span aria-hidden="true" className="opacity-40">
                  —
                </span>
                {t("risk", {flag})}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-xs/relaxed opacity-50">{t("disclaimer")}</p>

      {onStartOver ? (
        <button
          type="button"
          onClick={onStartOver}
          className="self-start rounded-full border border-black/10 px-6 py-3 text-sm font-medium transition-colors hover:border-black/25 dark:border-white/15 dark:hover:border-white/30"
        >
          {t("startOver")}
        </button>
      ) : null}
    </div>
  );
}
