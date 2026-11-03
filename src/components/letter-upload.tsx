"use client";

import {useRef, useState} from "react";
import {useLocale, useTranslations} from "next-intl";
import {ImageDecodeError, compressImage, formatBytes} from "@/lib/compress-image";
import {
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_PDF_TYPE,
  MAX_UPLOAD_BYTES,
  type LetterAnalysis,
  type UploadRejection,
  validateUpload,
} from "@/lib/letter-analysis";
import {readSse} from "@/lib/sse-client";
import LetterResult from "./letter-result";
import SaveLetter from "./save-letter";

const ACCEPT_ATTRIBUTE = [...ACCEPTED_IMAGE_TYPES, ACCEPTED_PDF_TYPE].join(",");
const MAX_MEGABYTES = MAX_UPLOAD_BYTES / 1024 / 1024;

type Phase =
  | "compressing"
  | "uploading"
  | "classifying"
  | "retrieving"
  | "reading"
  | "retrying";

/**
 * Keys that exist under the `UploadError` namespace. Typed as a union rather
 * than `string` so a message key that isn't in the catalogue fails to compile
 * instead of rendering blank in production.
 */
type UploadErrorKey =
  | UploadRejection
  | "decode"
  | "declined"
  | "invalidResult"
  | "rateLimited"
  | "unreachable"
  | "noApiKey"
  | "generic";

type State =
  | {name: "idle"}
  | {name: "ready"; file: File}
  | {name: "working"; phase: Phase; summary: string}
  | {name: "done"; analysis: LetterAnalysis; letterTypeKey: string | null}
  | {name: "retake"; reason: string | null}
  | {name: "error"; messageKey: UploadErrorKey};

export default function LetterUpload({signedIn}: {signedIn?: boolean}) {
  const t = useTranslations("Upload");
  const tError = useTranslations("UploadError");
  const tRetake = useTranslations("Retake");
  const locale = useLocale();

  const [state, setState] = useState<State>({name: "idle"});
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function choose(file: File | undefined) {
    if (!file) return;

    const rejection: UploadRejection | null = validateUpload(file);
    if (rejection) {
      setState({name: "error", messageKey: rejection});
      return;
    }

    setState({name: "ready", file});
  }

  function reset() {
    if (cameraInput.current) cameraInput.current.value = "";
    if (fileInput.current) fileInput.current.value = "";
    setState({name: "idle"});
  }

  async function analyze(file: File) {
    setState({name: "working", phase: "compressing", summary: ""});

    let prepared: File;
    try {
      prepared = await compressImage(file);
    } catch (error) {
      setState({
        name: "error",
        messageKey: error instanceof ImageDecodeError ? "decode" : "generic",
      });
      return;
    }

    // Compression happens before the size check that matters, because a 12MB
    // phone photo is usually well under the limit once resized.
    const rejection = validateUpload(prepared);
    if (rejection) {
      setState({name: "error", messageKey: rejection});
      return;
    }

    setState({name: "working", phase: "uploading", summary: ""});

    const body = new FormData();
    body.append("file", prepared);
    body.append("locale", locale);

    let response: Response;
    try {
      response = await fetch("/api/letters/analyze", {method: "POST", body});
    } catch {
      setState({name: "error", messageKey: "unreachable"});
      return;
    }

    // Validation failures come back as plain JSON, not a stream.
    if (!response.ok || !response.body) {
      let messageKey: UploadErrorKey = "generic";
      try {
        const failure = (await response.json()) as {code?: string};
        messageKey = mapCode(failure.code);
      } catch {
        /* keep the generic message */
      }
      setState({name: "error", messageKey});
      return;
    }

    let summary = "";
    let letterTypeKey: string | null = null;

    for await (const message of readSse(response.body)) {
      if (message.event === "status") {
        const {phase} = message.data as {phase: Phase};
        // A retry restarts the summary, so drop what was drawn so far.
        if (phase === "retrying") summary = "";
        setState({name: "working", phase, summary});
        continue;
      }

      if (message.event === "classified") {
        letterTypeKey = (message.data as {letterType?: string}).letterType ?? null;
        continue;
      }

      if (message.event === "sources") {
        // Informational; the result event carries what the UI renders.
        continue;
      }

      if (message.event === "summary") {
        const {delta} = message.data as {delta: string};
        summary += delta;
        setState({name: "working", phase: "reading", summary});
        continue;
      }

      if (message.event === "result") {
        const {analysis} = message.data as {analysis: LetterAnalysis};
        setState({name: "done", analysis, letterTypeKey});
        return;
      }

      if (message.event === "unreadable") {
        const {reason} = message.data as {reason: string | null};
        setState({name: "retake", reason});
        return;
      }

      if (message.event === "error") {
        const {code} = message.data as {code?: string};
        setState({name: "error", messageKey: mapCode(code)});
        return;
      }
    }

    // The stream ended without a verdict.
    setState({name: "error", messageKey: "generic"});
  }

  if (state.name === "done") {
    return (
      <div className="flex flex-col gap-6">
        <LetterResult analysis={state.analysis} onStartOver={reset} />
        {/* Offered here, not before: the reader can see what they would be
            saving and whether it was any use. */}
        <SaveLetter
          analysis={state.analysis}
          letterTypeKey={state.letterTypeKey}
          signedIn={signedIn}
        />
      </div>
    );
  }

  return (
    <div className="sheet settle rounded-sm px-6 py-9 sm:px-10 sm:py-12">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-3 max-w-xl text-lg/relaxed text-ink-soft">
        {t("subtitle")}
      </p>

      {/* Two inputs: `capture` opens the camera on a phone, the other is a
          normal file picker so a PDF or an existing photo also works. */}
      <input
        ref={cameraInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => choose(event.target.files?.[0])}
      />
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(event) => choose(event.target.files?.[0])}
      />

      {state.name === "working" ? (
        <WorkingPanel phase={state.phase} summary={state.summary} />
      ) : (
        <div className="mt-8 flex flex-col gap-4">
          {/* An envelope: the flap is drawn with a border, so the affordance
              reads as "put the letter in here". */}
          <div className="relative overflow-hidden border-2 border-dashed border-ink-faint/45 px-6 pt-14 pb-7">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-12 border-b-2 border-dashed border-ink-faint/35 [clip-path:polygon(0_0,100%_0,50%_100%)] bg-paper-shade/50"
            />
            <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => cameraInput.current?.click()}
              className="press border-2 border-ink bg-ink px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-paper hover:border-stamp hover:bg-stamp"
            >
              {t("takePhoto")}
            </button>
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="press border-2 border-ink/70 px-6 py-3.5 font-mono text-xs uppercase tracking-widest text-ink hover:border-stamp hover:text-stamp"
            >
              {t("chooseFile")}
            </button>
          </div>

            <p className="mt-5 text-center font-mono text-[0.65rem] uppercase tracking-wider text-ink-faint">
              {t("accepted", {megabytes: MAX_MEGABYTES})}
            </p>
          </div>

          {state.name === "ready" ? (
            <div className="flex flex-wrap items-center gap-3 border-y border-ink-faint/30 py-4">
              <p className="min-w-0 flex-1 truncate text-sm">
                {t("selectedFile", {
                  name: state.file.name,
                  size: formatBytes(state.file.size),
                })}
              </p>
              <button
                type="button"
                onClick={reset}
                className="font-mono text-xs uppercase tracking-wider text-ink-faint underline decoration-dotted underline-offset-4 hover:text-stamp"
              >
                {t("remove")}
              </button>
              <button
                type="button"
                onClick={() => analyze(state.file)}
                className="border-2 border-ink bg-ink px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp"
              >
                {t("analyze")}
              </button>
            </div>
          ) : null}

          {state.name === "retake" ? (
            <div
              role="status"
              className="border-2 border-dashed border-stamp/45 p-5"
            >
              <p className="font-medium">{tRetake("title")}</p>
              {state.reason ? (
                <p className="mt-1.5 text-sm opacity-80">{state.reason}</p>
              ) : null}
              <p className="mt-4 letterhead text-[0.7rem]">
                {tRetake("tipsHeading")}
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm opacity-80">
                <li>{tRetake("tipFlat")}</li>
                <li>{tRetake("tipLight")}</li>
                <li>{tRetake("tipFocus")}</li>
              </ul>
              <button
                type="button"
                onClick={() => cameraInput.current?.click()}
                className="mt-5 border-2 border-ink bg-ink px-5 py-2.5 font-mono text-xs uppercase tracking-widest text-paper transition-colors hover:border-stamp hover:bg-stamp"
              >
                {tRetake("tryAgain")}
              </button>
            </div>
          ) : null}

          {state.name === "error" ? (
            <div role="alert" className="border-2 border-stamp/50 p-5">
              <p className="text-sm">
                {tError(state.messageKey, {megabytes: MAX_MEGABYTES})}
              </p>
            </div>
          ) : null}
        </div>
      )}

      <p className="mt-8 font-mono text-[0.65rem] text-ink-faint">{t("privacy")}</p>
    </div>
  );
}

function WorkingPanel({phase, summary}: {phase: Phase; summary: string}) {
  const t = useTranslations("Upload");

  return (
    <div className="mt-8 border-y border-ink-faint/30 py-6">
      <p
        className="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-wider text-ink-faint"
        aria-live="polite"
      >
        <span
          aria-hidden="true"
          className="size-1.5 animate-pulse rounded-full bg-stamp"
        />
        {t(phase)}
      </p>

      {/* The streamed summary, so there is something to read long before the
          structured result is finished. */}
      {summary ? (
        /* `writing` draws a caret after the text, so the pause between
           chunks reads as someone still writing rather than as a stall. */
        <p className="writing mt-4 text-lg/relaxed whitespace-pre-line">
          {summary}
        </p>
      ) : (
        /* Empty ruled lines, waiting to be written on. */
        <div className="mt-4 flex flex-col gap-3" aria-hidden="true">
          <div className="h-px w-full bg-rule" />
          <div className="h-px w-full bg-rule" />
          <div className="h-px w-4/6 bg-rule" />
        </div>
      )}
    </div>
  );
}

/** Maps a server error code onto an `UploadError` message key. */
function mapCode(code: string | undefined): UploadErrorKey {
  switch (code) {
    case "too_large":
      return "tooLarge";
    case "bad_type":
      return "badType";
    case "empty_file":
      return "empty";
    case "declined":
      return "declined";
    case "invalid_result":
      return "invalidResult";
    case "rate_limited":
      return "rateLimited";
    case "unreachable":
      return "unreachable";
    case "no_api_key":
      return "noApiKey";
    default:
      return "generic";
  }
}
