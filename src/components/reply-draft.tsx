"use client";

import {useState} from "react";
import {useLocale, useTranslations} from "next-intl";
import {ALLOWED_REPLY_TYPES, type ReplyType} from "@/lib/reply-guardrails";

type Result =
  | {kind: "none"}
  | {kind: "refused"; reason: string | null}
  | {
      kind: "draft";
      subject: string;
      official: string;
      translated: string;
      placeholders: string[];
    };

export default function ReplyDraft({letterId}: {letterId: string}) {
  const t = useTranslations("Detail");
  const tType = useTranslations("ReplyType");
  const tError = useTranslations("AuthError");
  const locale = useLocale();

  const [replyType, setReplyType] = useState<ReplyType>(ALLOWED_REPLY_TYPES[0]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<Result>({kind: "none"});
  const [copied, setCopied] = useState(false);

  async function draft(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(false);
    setResult({kind: "none"});

    try {
      const response = await fetch(`/api/letters/${letterId}/draft`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({replyType, notes, locale}),
      });

      const data = (await response.json().catch(() => ({}))) as {
        refused?: boolean;
        reason?: string | null;
        subject?: string;
        draftOfficial?: string;
        draftTranslated?: string;
        placeholders?: string[];
      };

      if (!response.ok && !data.refused) {
        setError(true);
        return;
      }

      if (data.refused) {
        setResult({kind: "refused", reason: data.reason ?? null});
        return;
      }

      setResult({
        kind: "draft",
        subject: data.subject ?? "",
        official: data.draftOfficial ?? "",
        translated: data.draftTranslated ?? "",
        placeholders: data.placeholders ?? [],
      });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked; the text is on screen to select */
    }
  }

  return (
    <section className="rounded-2xl border border-black/10 p-6 dark:border-white/15">
      <h2 className="text-base font-semibold">{t("draftTitle")}</h2>
      {/* The limit is stated before they choose, not after they ask for
          something we refuse. */}
      <p className="mt-1.5 text-xs/relaxed opacity-60">{t("draftPrompt")}</p>

      <form onSubmit={draft} className="mt-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium opacity-60">{t("draftType")}</span>
          <select
            value={replyType}
            onChange={(event) => setReplyType(event.target.value as ReplyType)}
            className="cursor-pointer rounded-xl border border-black/10 bg-transparent px-4 py-2.5 text-sm dark:border-white/15"
          >
            {ALLOWED_REPLY_TYPES.map((type) => (
              <option key={type} value={type}>
                {tType(type)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium opacity-60">{t("draftNotes")}</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            maxLength={1000}
            className="rounded-xl border border-black/10 bg-transparent px-4 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none dark:border-white/15"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="self-start rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-50"
        >
          {busy ? t("drafting") : t("draftGenerate")}
        </button>
      </form>

      {result.kind === "refused" ? (
        <div
          role="status"
          className="mt-5 rounded-xl border-2 border-amber-500/50 p-5"
        >
          <p className="text-sm font-semibold">{t("draftRefusedTitle")}</p>
          {result.reason ? (
            <p className="mt-2 text-sm/relaxed opacity-80">{result.reason}</p>
          ) : null}
        </div>
      ) : null}

      {result.kind === "draft" ? (
        <div className="mt-5 flex flex-col gap-4">
          {result.subject ? (
            <p className="text-sm">
              <span className="opacity-50">{t("draftSubject")}: </span>
              {result.subject}
            </p>
          ) : null}

          {/* Side by side: what gets sent, and what it says. The reader has to
              be able to check a letter they cannot read before sending it. */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-medium tracking-wide uppercase opacity-50">
                {t("draftOfficial")}
              </h3>
              <pre className="mt-2 rounded-xl border border-black/10 p-4 text-sm/relaxed whitespace-pre-wrap dark:border-white/15">
                {result.official}
              </pre>
              <button
                type="button"
                onClick={() => copy(result.official)}
                className="mt-2 text-xs underline underline-offset-4 opacity-60 hover:opacity-100"
              >
                {copied ? t("copied") : t("copy")}
              </button>
            </div>

            {result.translated ? (
              <div>
                <h3 className="text-xs font-medium tracking-wide uppercase opacity-50">
                  {t("draftTranslated")}
                </h3>
                <pre className="mt-2 rounded-xl border border-dashed border-black/10 p-4 text-sm/relaxed whitespace-pre-wrap opacity-80 dark:border-white/15">
                  {result.translated}
                </pre>
              </div>
            ) : null}
          </div>

          {result.placeholders.length > 0 ? (
            <p className="text-xs opacity-60">
              {t("placeholdersNote")} {result.placeholders.join(", ")}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-400">
          {tError("generic")}
        </p>
      ) : null}
    </section>
  );
}
