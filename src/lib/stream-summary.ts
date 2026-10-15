/**
 * Pulls the `summary` field out of a partially-received JSON object.
 *
 * Structured outputs arrive as one JSON text block, so there is nothing useful
 * to show until the whole object lands - which is exactly the pause that makes
 * a page feel slow. Reading the summary out of the buffer as it arrives lets us
 * stream that one field to the reader while the rest is still being written.
 *
 * `summary` sits near the front of the schema so it is generated early.
 */

/**
 * Decodes a JSON string body that may be cut off mid-escape.
 *
 * A chunk boundary can land between `\` and `n`, or inside a `\uXXXX`, and
 * neither is valid JSON on its own - so trim an incomplete tail before parsing.
 */
function decodePartialJsonString(raw: string): string {
  let safe = raw;

  // A trailing odd number of backslashes means the last one escapes something
  // we have not received yet.
  const withoutTrailing = safe.replace(/\\+$/, "");
  if ((safe.length - withoutTrailing.length) % 2 === 1) {
    safe = safe.slice(0, -1);
  }

  // A `\u` escape needs all four hex digits.
  safe = safe.replace(/\\u[0-9a-fA-F]{0,3}$/, "");

  try {
    return JSON.parse(`"${safe}"`) as string;
  } catch {
    return "";
  }
}

export type SummaryProgress = {text: string; complete: boolean};

/**
 * Returns the summary decoded so far, or null if the field hasn't started yet.
 */
export function extractSummaryProgress(buffer: string): SummaryProgress | null {
  const opening = buffer.match(/"summary"\s*:\s*"/);
  if (opening?.index === undefined) return null;

  const start = opening.index + opening[0].length;
  let index = start;
  let complete = false;

  while (index < buffer.length) {
    const char = buffer[index];

    if (char === "\\") {
      index += 2;
      continue;
    }

    if (char === '"') {
      complete = true;
      break;
    }

    index++;
  }

  return {
    text: decodePartialJsonString(buffer.slice(start, index)),
    complete,
  };
}
