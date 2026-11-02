import Anthropic from "@anthropic-ai/sdk";
import {resolveLocale} from "@/lib/explain-request";
import {
  MAX_UPLOAD_BYTES,
  buildAnalysisRequest,
  buildClassificationRequest,
  isAcceptedType,
  letterAnalysisSchema,
  letterClassificationSchema,
} from "@/lib/letter-analysis";
import {formatChunksForPrompt, retrieveChunks} from "@/lib/retrieval";
import {extractSummaryProgress} from "@/lib/stream-summary";

export const maxDuration = 60;

const encoder = new TextEncoder();

/** One Server-Sent Event. */
function sse(event: string, data: unknown): Uint8Array {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function jsonError(message: string, status: number, code: string) {
  return Response.json({error: message, code}, {status});
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return jsonError(
      "ANTHROPIC_API_KEY is not set on the server.",
      500,
      "no_api_key",
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Send the letter as multipart/form-data.", 400, "bad_body");
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return jsonError("Attach the letter as `file`.", 400, "no_file");
  }

  if (!isAcceptedType(file.type)) {
    return jsonError(
      `Unsupported file type ${file.type || "(none)"}. Send a JPEG, PNG, WebP or PDF.`,
      415,
      "bad_type",
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return jsonError(
      `That file is ${Math.round(file.size / 1024 / 1024)} MB; the limit is ${
        MAX_UPLOAD_BYTES / 1024 / 1024
      } MB.`,
      413,
      "too_large",
    );
  }

  if (file.size === 0) {
    return jsonError("That file is empty.", 400, "empty_file");
  }

  const locale = resolveLocale(form.get("locale"));
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
  const client = new Anthropic();

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(sse(event, data));

      try {
        // ---------------------------------------------------------------
        // Pass one: is it readable, and what should we retrieve?
        // ---------------------------------------------------------------
        send("status", {phase: "classifying"});

        const classifyStream = client.messages.stream(
          buildClassificationRequest({mediaType: file.type, base64, locale}),
        );
        const classifyMessage = await classifyStream.finalMessage();

        if (classifyMessage.stop_reason === "refusal") {
          send("error", {
            code: "declined",
            message: "Claude declined to read this document.",
            category: classifyMessage.stop_details?.category ?? null,
          });
          controller.close();
          return;
        }

        const classification = letterClassificationSchema.safeParse(
          safeJsonParse(collectText(classifyMessage)),
        );

        if (!classification.success) {
          send("error", {
            code: "invalid_result",
            message: "Could not classify the letter.",
          });
          controller.close();
          return;
        }

        // Bail before the expensive pass - guessing at a blurry deadline is
        // worse than admitting the photo is unusable.
        if (!classification.data.readable) {
          send("unreadable", {
            reason: classification.data.unreadable_reason,
            locale,
          });
          controller.close();
          return;
        }

        const letterType = classification.data.letter_type_key;
        send("classified", {
          letterType,
          label: classification.data.letter_type_label,
        });

        // ---------------------------------------------------------------
        // Retrieval
        // ---------------------------------------------------------------
        send("status", {phase: "retrieving"});

        const retrieval = await retrieveChunks({
          query: classification.data.retrieval_query,
          letterType: letterType === "other" ? null : letterType,
        });

        send("sources", {
          found: retrieval.chunks.length,
          reason: retrieval.reason,
          urls: [...new Set(retrieval.chunks.map((chunk) => chunk.url))],
        });

        const sourcesBlock =
          retrieval.chunks.length > 0
            ? formatChunksForPrompt(retrieval.chunks)
            : null;

        const allowedUrls = new Set(retrieval.chunks.map((chunk) => chunk.url));

        // ---------------------------------------------------------------
        // Pass two: the grounded analysis, retried once if malformed
        // ---------------------------------------------------------------
        const requestParams = buildAnalysisRequest({
          mediaType: file.type,
          base64,
          locale,
          sources: sourcesBlock,
        });

        const MAX_ATTEMPTS = 2;

        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          send("status", {phase: "reading", attempt});

          let buffer = "";
          let sentSummary = 0;

          const stream = client.messages.stream(requestParams);

          stream.on("text", (delta) => {
            buffer += delta;
            const progress = extractSummaryProgress(buffer);
            if (progress && progress.text.length > sentSummary) {
              send("summary", {delta: progress.text.slice(sentSummary)});
              sentSummary = progress.text.length;
            }
          });

          const message = await stream.finalMessage();

          if (message.stop_reason === "refusal") {
            send("error", {
              code: "declined",
              message: "Claude declined to read this document.",
              category: message.stop_details?.category ?? null,
            });
            controller.close();
            return;
          }

          const parsed = letterAnalysisSchema.safeParse(
            safeJsonParse(collectText(message)),
          );

          if (!parsed.success) {
            if (attempt < MAX_ATTEMPTS) {
              send("status", {
                phase: "retrying",
                reason:
                  message.stop_reason === "max_tokens"
                    ? "truncated"
                    : "invalid_json",
              });
              continue;
            }

            send("error", {
              code: "invalid_result",
              message: "Claude's answer did not match the expected shape twice.",
            });
            controller.close();
            return;
          }

          const analysis = parsed.data;

          if (!analysis.readable) {
            send("unreadable", {
              reason: analysis.unreadable_reason,
              locale,
            });
            controller.close();
            return;
          }

          send("result", {
            // Drop any citation that was not in what we actually supplied. A
            // model citing a URL from memory would look identical to a real
            // source in the UI, which is the whole failure this guards.
            analysis: withVerifiedCitations(analysis, allowedUrls),
            letterType,
            sources: {
              found: retrieval.chunks.length,
              reason: retrieval.reason,
            },
            locale,
            model: message.model,
            usage: {
              inputTokens: message.usage.input_tokens,
              outputTokens: message.usage.output_tokens,
            },
          });
          controller.close();
          return;
        }
      } catch (error) {
        send("error", describeFailure(error));
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      // Stops intermediaries buffering the stream into one lump.
      "X-Accel-Buffering": "no",
    },
  });
}

/**
 * Strips citations we did not supply, and recomputes `grounded` from what
 * survives, so the flag can never claim more support than exists.
 */
function withVerifiedCitations<T extends {
  action_steps: Array<{step: string; citations: string[]}>;
  grounded: boolean;
}>(analysis: T, allowedUrls: Set<string>): T {
  const action_steps = analysis.action_steps.map((step) => ({
    ...step,
    citations: step.citations.filter((url) => allowedUrls.has(url)),
  }));

  return {
    ...analysis,
    action_steps,
    grounded: action_steps.some((step) => step.citations.length > 0),
  };
}

function collectText(message: Anthropic.Message): string {
  return message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((block) => block.text)
    .join("");
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function describeFailure(error: unknown): {code: string; message: string} {
  if (error instanceof Anthropic.AuthenticationError) {
    return {code: "no_api_key", message: "ANTHROPIC_API_KEY was rejected."};
  }
  if (error instanceof Anthropic.RateLimitError) {
    return {code: "rate_limited", message: "Rate limited. Try again shortly."};
  }
  if (error instanceof Anthropic.BadRequestError) {
    return {code: "bad_request", message: error.message};
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return {code: "unreachable", message: "Could not reach the Claude API."};
  }
  if (error instanceof Anthropic.APIError) {
    return {code: "api_error", message: "Claude API error."};
  }
  return {code: "unknown", message: "Something went wrong reading the letter."};
}
