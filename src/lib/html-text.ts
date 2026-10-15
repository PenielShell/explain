/**
 * Turns an official page into plain text for matching, chunking and embedding.
 *
 * Written for the pages this corpus actually uses. gesetze-im-internet.de
 * serves HTML numeric entities for everything non-ASCII (`&#167;` for §, and
 * so umlauts too), which is why a naive `html.includes("Säumniszuschläge")`
 * silently fails on a page that is perfectly correct.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  shy: "",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  Auml: "Ä",
  Ouml: "Ö",
  Uuml: "Ü",
  szlig: "ß",
  sect: "§",
  euro: "€",
  ndash: "–",
  mdash: "—",
  laquo: "«",
  raquo: "»",
  bdquo: "„",
  ldquo: "“",
  rdquo: "”",
};

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-zA-Z]+);/g, (match, name) =>
      name in NAMED_ENTITIES ? NAMED_ENTITIES[name] : match,
    );
}

/** Blocks whose text is navigation furniture, not content. */
const DROPPED_BLOCKS =
  /<(script|style|noscript|svg|nav|header|footer|form|aside)\b[^>]*>[\s\S]*?<\/\1>/gi;

/** Tags that should become a line break rather than running words together. */
const BLOCK_LEVEL =
  /<\/?(p|div|br|li|tr|h[1-6]|section|article|td|th|dt|dd|blockquote)\b[^>]*>/gi;

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(DROPPED_BLOCKS, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(BLOCK_LEVEL, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t ]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
