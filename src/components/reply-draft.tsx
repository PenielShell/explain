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
    <section className="sheet rounded-sm p-6">
      <h2 className="text-base font-semibold">{t("draftTitle")}</h2>
      {/* The limit is stated before they choose, not after they ask for
          something we refuse. */}
      <p className="mt-1.5 font-mono text-[0.65rem]/relaxed text-ink-faint">{t("draftPrompt")}</p>

      <form onSubmit={draft} className="mt-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="letterhead text-[0.7rem]">{t("draftType")}</span>
          <select
            value={replyType}
            onChange={(event) => setReplyType(event.target.value as ReplyType)}
            className="border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
          >
            {ALLOWED_REPLY_TYPES.map((type) => (
              <option key={type} value={type}>
                {tType(type)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="letterhead text-[0.7rem]">{t("draftNotes")}</span>
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            maxLength={1000}
            className="border-0 border-b-2 border-ink-faint/40 bg-transparent px-1 py-2 text-base focus-visible:border-stamp focus-visible:outline-none"
          />
        </label>

        <button
          type="submit"
          disabled={busy}
          className="self-start border-2 border-ink bg-ink px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp disabled:opacity-50"
        >
          {busy ? t("drafting") : t("draftGenerate")}
        </button>
      </form>

      {result.kind === "refused" ? (
        <div
          role="status"
          className="mt-5 border-2 border-dashed border-stamp/45 p-5"
        >
          <p className="text-sm font-semibold">{t("draftRefusedTitle")}</p>
          {result.reason ? (
            <p className="mt-2 text-base/relaxed text-ink-soft">{result.reason}</p>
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
              <h3 className="letterhead text-[0.7rem]">
                {t("draftOfficial")}
              </h3>
              <pre className="mt-2 rounded-xl border border-black/10 p-4 text-sm/relaxed whitespace-pre-wrap dark:border-white/15">
                {result.official}
              </pre>
              <button
                type="button"
                onClick={() => copy(result.official)}
                className="mt-2 font-mono text-[0.65rem] uppercase tracking-wider text-ink-faint underline decoration-dotted underline-offset-4 hover:text-stamp"
              >
                {copied ? t("copied") : t("copy")}
              </button>
            </div>

            {result.translated ? (
              <div>
                <h3 className="letterhead text-[0.7rem]">
                  {t("draftTranslated")}
                </h3>
                <pre className="mt-2 rounded-xl border border-dashed border-black/10 p-4 text-sm/relaxed whitespace-pre-wrap opacity-80 dark:border-white/15">
                  {result.translated}
                </pre>
              </div>
            ) : null}
          </div>

          {result.placeholders.length > 0 ? (
            <p className="font-mono text-[0.65rem] text-ink-faint">
              {t("placeholdersNote")} {result.placeholders.join(", ")}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 text-base text-stamp">
          {tError("generic")}
        </p>
      ) : null}
    </section>
  );
}
