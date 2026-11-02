import type {SupabaseClient} from "@supabase/supabase-js";
import {formatChunksForPrompt, retrieveChunks} from "@/lib/retrieval";
import type {StoredLetter} from "@/lib/letters-repo";

export type LetterContext = {
  letterBlock: string;
  sourcesBlock: string | null;
  allowedUrls: Set<string>;
  sourceCount: number;
};

/**
 * Assembles what a follow-up answer is allowed to draw on: the letter itself,
 * and official passages retrieved for the question that was asked.
 *
 * The question drives retrieval, not the original classification query - a
 * reader asking "what happens if I miss the date" needs different passages
 * than the first pass did.
 */
export async function buildLetterContext(
  supabase: SupabaseClient,
  letter: StoredLetter,
  question: string,
): Promise<LetterContext> {
  const analysis = letter.analysis;

  const letterBlock = [
    "<letter>",
    analysis?.letter_text?.trim() ||
      letter.explanation ||
      "(the text of this letter was not stored)",
    "</letter>",
    "",
    "<what_we_extracted>",
    JSON.stringify(
      {
        sender: letter.sender,
        letter_type: letter.title,
        reference_number: letter.reference_code,
        deadline: letter.deadlines?.[0]?.due_on ?? analysis?.deadline_date ?? null,
        amount: analysis
          ? {value: analysis.amount_value, currency: analysis.amount_currency}
          : null,
        urgency: analysis?.urgency ?? null,
      },
      null,
      2,
    ),
    "</what_we_extracted>",
  ].join("\n");

  const retrieval = await retrieveChunks({
    query: question,
    letterType:
      letter.letter_type_key && letter.letter_type_key !== "other"
        ? letter.letter_type_key
        : null,
  });

  return {
    letterBlock,
    sourcesBlock:
      retrieval.chunks.length > 0
        ? formatChunksForPrompt(retrieval.chunks)
        : null,
    allowedUrls: new Set(retrieval.chunks.map((chunk) => chunk.url)),
    sourceCount: retrieval.chunks.length,
  };
}

export const CHAT_SYSTEM_PROMPT = `You answer follow-up questions about one
official letter, for someone who found it hard to read.

What you may use:
- The letter itself, in the <letter> block.
- What was already extracted from it, in <what_we_extracted>.
- The official passages in <source> blocks, if any are provided.

Rules:
- Answer from those only. If the letter and the sources do not answer the
  question, say so plainly and suggest who could - the sender, an advice
  service, a Sozialverband.
- Never invent a date, an amount, a reference number or a consequence.
- Cite a source only by the exact url attribute it was given. Never cite a URL
  that was not provided, and never one from memory.
- Keep it short and plain. Two or three sentences is usually enough.
- You are not a lawyer and must not imply otherwise. Do not tell the reader
  whether to object, admit, dispute or pay.`;
