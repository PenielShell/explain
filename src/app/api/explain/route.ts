import Anthropic from "@anthropic-ai/sdk";
import {NextResponse} from "next/server";
import {
  MAX_INPUT_CHARS,
  MODEL,
  buildExplainRequest,
  resolveLocale,
} from "@/lib/explain-request";

// Claude calls can run for a while; the Vercel default would cut this short.
export const maxDuration = 60;

// `new Anthropic()` reads ANTHROPIC_API_KEY from the server environment. The key
// is never sent to the browser: this module only ever runs on the server, and
// the variable has no NEXT_PUBLIC_ prefix.
function getClient() {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  return new Anthropic();
}

/**
 * Configuration check. Reports whether the key is present without calling the
 * API, so it costs nothing to hit.
 */
export async function GET() {
  return NextResponse.json({
    ok: Boolean(process.env.ANTHROPIC_API_KEY),
    keyConfigured: Boolean(process.env.ANTHROPIC_API_KEY),
    model: MODEL,
  });
}

export async function POST(request: Request) {
  const client = getClient();

  if (!client) {
    return NextResponse.json(
      {error: "ANTHROPIC_API_KEY is not set on the server."},
      {status: 500},
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({error: "Body must be JSON."}, {status: 400});
  }

  const {text, locale} = (body ?? {}) as {text?: unknown; locale?: unknown};

  if (typeof text !== "string" || text.trim().length === 0) {
    return NextResponse.json(
      {error: "Provide a non-empty `text` string."},
      {status: 400},
    );
  }

  if (text.length > MAX_INPUT_CHARS) {
    return NextResponse.json(
      {
        error: `\`text\` is ${text.length} characters; the limit is ${MAX_INPUT_CHARS}.`,
      },
      {status: 413},
    );
  }

  // Answer in the reader's UI language, defaulting to the app's default locale.
  const replyLocale = resolveLocale(locale);

  try {
    const response = await client.beta.messages.create(
      buildExplainRequest({text, locale: replyLocale}),
    );

    // A classifier can decline the whole chain; check before reading content.
    if (response.stop_reason === "refusal") {
      return NextResponse.json(
        {
          error: "Claude declined this request.",
          category: response.stop_details?.category ?? null,
        },
        {status: 422},
      );
    }

    const explanation = response.content
      .filter(
        (block): block is Anthropic.Beta.BetaTextBlock => block.type === "text",
      )
      .map((block) => block.text)
      .join("\n")
      .trim();

    return NextResponse.json({
      explanation,
      locale: replyLocale,
      model: response.model,
      stopReason: response.stop_reason,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
      },
    });
  } catch (error) {
    // Most specific first: a bad request and a dead key need different fixes.
    if (error instanceof Anthropic.BadRequestError) {
      return NextResponse.json(
        {error: "Claude rejected the request.", detail: error.message},
        {status: 400},
      );
    }
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        {error: "ANTHROPIC_API_KEY was rejected."},
        {status: 500},
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        {error: "Rate limited. Try again shortly."},
        {status: 429},
      );
    }
    if (error instanceof Anthropic.APIConnectionError) {
      return NextResponse.json(
        {error: "Could not reach the Claude API."},
        {status: 502},
      );
    }
    if (error instanceof Anthropic.APIError) {
      return NextResponse.json(
        {error: "Claude API error.", status: error.status},
        {status: 502},
      );
    }
    throw error;
  }
}
