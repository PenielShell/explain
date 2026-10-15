/**
 * Minimal Server-Sent Events reader for `fetch` responses.
 *
 * `EventSource` only speaks GET, and we need to POST a file, so the stream is
 * read and framed by hand.
 */

export type SseMessage = {event: string; data: unknown};

/** Parses one `event:`/`data:` block. Exported so it can be tested directly. */
export function parseSseBlock(block: string): SseMessage | null {
  let event = "message";
  const dataLines: string[] = [];

  for (const line of block.split("\n")) {
    if (line.startsWith(":")) continue; // comment / keep-alive
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;

  const raw = dataLines.join("\n");
  try {
    return {event, data: JSON.parse(raw)};
  } catch {
    return {event, data: raw};
  }
}

export async function* readSse(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseMessage> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, {stream: true});

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const message = parseSseBlock(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (message) yield message;
        boundary = buffer.indexOf("\n\n");
      }
    }

    // A final block with no trailing blank line.
    const tail = parseSseBlock(buffer);
    if (tail) yield tail;
  } finally {
    reader.releaseLock();
  }
}
