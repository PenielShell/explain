/**
 * Splits an official page into chunks for embedding.
 *
 * Paragraph-first, because these pages are legal and administrative prose
 * where a sentence cut in half changes what it says. A chunk that ends
 * mid-clause also embeds badly: the vector describes a fragment rather than a
 * rule.
 */

export type Chunk = {index: number; content: string};

export type ChunkOptions = {
  /** Target size in characters. Roughly 300 tokens of German at 1200. */
  targetChars?: number;
  /** Carried from the end of the previous chunk, so a rule split across a
   *  boundary is still retrievable from either side. */
  overlapChars?: number;
  /** Below this, a trailing fragment is folded into the previous chunk. */
  minChars?: number;
};

export function chunkText(
  text: string,
  {targetChars = 1200, overlapChars = 150, minChars = 200}: ChunkOptions = {},
): Chunk[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter((paragraph) => paragraph.length > 0);

  const pieces: string[] = [];
  let current = "";

  const flush = () => {
    if (current.trim().length > 0) pieces.push(current.trim());
    current = "";
  };

  for (const paragraph of paragraphs) {
    // A single paragraph longer than the target is split on sentence ends.
    if (paragraph.length > targetChars) {
      flush();
      for (const sentence of splitSentences(paragraph, targetChars)) {
        if (current.length + sentence.length + 1 > targetChars) flush();
        current += (current ? " " : "") + sentence;
      }
      continue;
    }

    if (current.length + paragraph.length + 2 > targetChars) flush();
    current += (current ? "\n\n" : "") + paragraph;
  }
  flush();

  // Fold a too-small tail back into its predecessor rather than embedding a
  // stub that will match everything weakly.
  if (pieces.length > 1 && pieces[pieces.length - 1].length < minChars) {
    const tail = pieces.pop()!;
    pieces[pieces.length - 1] += `\n\n${tail}`;
  }

  return pieces.map((content, index) => ({
    index,
    content:
      index === 0 || overlapChars <= 0
        ? content
        : `${tailOf(pieces[index - 1], overlapChars)}\n\n${content}`,
  }));
}

function tailOf(text: string, chars: number): string {
  if (text.length <= chars) return text;
  const tail = text.slice(-chars);
  // Start the overlap at a word boundary so it reads as text, not mid-word.
  const space = tail.indexOf(" ");
  return space === -1 ? tail : tail.slice(space + 1);
}

function splitSentences(paragraph: string, targetChars: number): string[] {
  // German legal prose is full of "§ 60 Abs. 1" and "z. B.", so a split on
  // every period would shred it. Only break where a period is followed by
  // whitespace and a capital letter or a section sign.
  const parts = paragraph.split(/(?<=[.!?:])\s+(?=[A-ZÄÖÜ§(])/);
  const out: string[] = [];

  for (const part of parts) {
    if (part.length <= targetChars) {
      out.push(part);
      continue;
    }
    // Still too long: fall back to hard slicing on word boundaries.
    let rest = part;
    while (rest.length > targetChars) {
      const cut = rest.lastIndexOf(" ", targetChars);
      const at = cut > targetChars * 0.6 ? cut : targetChars;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }

  return out;
}
