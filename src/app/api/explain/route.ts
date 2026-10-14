import Anthropic from "@anthropic-ai/sdk";
import {NextResponse} from "next/server";
import {routing} from "@/i18n/routing";

// Claude calls can run for a while; the Vercel default would cut this short.
export const maxDuration = 60;

const MODEL = "claude-opus-5-5";
const MAX_INPUT_CHARS = 20_000;

const SYSTEM_PROMPT = `You explain official letters from government bodies and
institutions to people who find them hard to read.

Rules:
- Use plain language. No jargon, and no legal or bureaucratic phrasing.
- Do not invent facts, deadlines, amounts or obligations that are not in the text.
- If the letter is unclear about something important, say so plainly.
- Keep it short: what this is, what it means for the reader, what to do next.
- You are not giving legal advice. Do not pretend to.`;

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
  const replyLocale =
    typeof locale === "string" &&
    (routing.locales as readonly string[]).includes(locale)
      ? locale
      : routing.defaultLocale;

  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4096,
      // Opus 5.5 always thinks, so `thinking` is omitted. Its effort default is
      // `medium`; set explicitly so a future default change can't move it.
      output_config: {effort: "medium"},
      // Re-runs the request on a fallback model if a safety classifier declines.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Explain this letter. Reply in the language with the BCP 47 tag "${replyLocale}".\n\n---\n${text}`,
        },
      ],
    });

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
