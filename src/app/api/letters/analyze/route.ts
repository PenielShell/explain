import Anthropic from "@anthropic-ai/sdk";
import {resolveLocale} from "@/lib/explain-request";
import {
  MAX_UPLOAD_BYTES,
  buildAnalysisRequest,
  isAcceptedType,
  letterAnalysisSchema,
} from "@/lib/letter-analysis";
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

  const requestParams = buildAnalysisRequest({
    mediaType: file.type,
    base64,
    locale,
  });

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(sse(event, data));

      // Up to two attempts: structured outputs make malformed JSON unlikely,
      // but a truncated or declined response still has to be survivable.
      const MAX_ATTEMPTS = 2;

      try {
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          send("status", {phase: "reading", attempt});

          let buffer = "";
          let sentSummary = 0;

          const stream = client.messages.stream(requestParams);

          stream.on("text", (delta) => {
            buffer += delta;

            // Surface the summary while the rest of the object is still coming.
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
              // Tell the client so it can reset any partial summary it drew.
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

          // Never dress up an unreadable scan as an analysis.
          if (!analysis.readable) {
            send("unreadable", {
              reason: analysis.unreadable_reason,
              locale,
            });
            controller.close();
            return;
          }

          send("result", {
            analysis,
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
