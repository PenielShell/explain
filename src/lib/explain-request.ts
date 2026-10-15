import type Anthropic from "@anthropic-ai/sdk";
import {routing} from "@/i18n/routing";

export const MODEL = "claude-opus-5-5";
export const MAX_INPUT_CHARS = 20_000;

export const SYSTEM_PROMPT = `You explain official letters from government bodies and
institutions to people who find them hard to read.

Rules:
- Use plain language. No jargon, and no legal or bureaucratic phrasing.
- Do not invent facts, deadlines, amounts or obligations that are not in the text.
- If the letter is unclear about something important, say so plainly.
- Keep it short: what this is, what it means for the reader, what to do next.
- You are not giving legal advice. Do not pretend to.`;

/** Falls back to the default locale rather than rejecting an unknown one. */
export function resolveLocale(locale: unknown): string {
  return typeof locale === "string" &&
    (routing.locales as readonly string[]).includes(locale)
    ? locale
    : routing.defaultLocale;
}

/**
 * The single source of truth for the request we send Claude.
 *
 * The route and the fixture recorder both go through here, so a recorded
 * fixture always reflects the request the app actually makes.
 */
export function buildExplainRequest({
  text,
  locale,
}: {
  text: string;
  locale: string;
}): Anthropic.Beta.MessageCreateParamsNonStreaming {
  return {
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
        content: `Explain this letter. Reply in the language with the BCP 47 tag "${locale}".\n\n---\n${text}`,
      },
    ],
  };
}
