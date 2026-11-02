import {describe, expect, it} from "vitest";
import {parseSseBlock, readSse} from "@/lib/sse-client";

function streamOf(text: string, chunkSize = 9): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;

  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + chunkSize));
      offset += chunkSize;
    },
  });
}

describe("parseSseBlock", () => {
  it("reads the event name and JSON payload", () => {
    expect(parseSseBlock('event: result\ndata: {"ok":true}')).toEqual({
      event: "result",
      data: {ok: true},
    });
  });

  it("defaults the event name to message", () => {
    expect(parseSseBlock('data: {"a":1}')).toEqual({
      event: "message",
      data: {a: 1},
    });
  });

  it("returns the raw string when the payload is not JSON", () => {
    expect(parseSseBlock("event: ping\ndata: pong")).toEqual({
      event: "ping",
      data: "pong",
    });
  });

  it("ignores keep-alive comments", () => {
    expect(parseSseBlock(": keep-alive")).toBeNull();
  });

  it("ignores a block with no data line", () => {
    expect(parseSseBlock("event: result")).toBeNull();
  });
});

describe("readSse", () => {
  it("yields every event, even when chunks split mid-frame", async () => {
    const body =
      'event: status\ndata: {"phase":"reading"}\n\n' +
      'event: summary\ndata: {"delta":"Hello "}\n\n' +
      'event: summary\ndata: {"delta":"world"}\n\n' +
      'event: result\ndata: {"done":true}\n\n';

    const seen: Array<{event: string; data: unknown}> = [];
    for await (const message of readSse(streamOf(body, 5))) seen.push(message);

    expect(seen.map((m) => m.event)).toEqual([
      "status",
      "summary",
      "summary",
      "result",
    ]);
    expect(seen[1].data).toEqual({delta: "Hello "});
    expect(seen[3].data).toEqual({done: true});
  });

  it("yields a trailing frame with no blank line after it", async () => {
    const seen = [];
    for await (const message of readSse(streamOf('event: end\ndata: {"a":1}')))
      seen.push(message);

    expect(seen).toEqual([{event: "end", data: {a: 1}}]);
  });

  it("does not split multi-byte characters across chunks", async () => {
    // One byte at a time cuts straight through the UTF-8 for "ü".
    const seen = [];
    for await (const message of readSse(
      streamOf('event: summary\ndata: {"delta":"für"}\n\n', 1),
    ))
      seen.push(message);

    expect(seen).toEqual([{event: "summary", data: {delta: "für"}}]);
  });
});
