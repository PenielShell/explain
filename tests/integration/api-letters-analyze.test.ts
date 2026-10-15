import {readFileSync} from "node:fs";
import {join} from "node:path";
import {AuthenticationError, RateLimitError} from "@anthropic-ai/sdk";
import {beforeEach, describe, expect, it, vi} from "vitest";
import {MAX_UPLOAD_BYTES} from "@/lib/letter-analysis";
import {readSse} from "@/lib/sse-client";

const {stream} = vi.hoisted(() => ({stream: vi.fn()}));

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();

  function MockAnthropic() {
    return {messages: {stream}};
  }

  // Chaining the prototype keeps the SDK's (non-enumerable) static error
  // classes reachable, which the route needs for its instanceof checks.
  Object.setPrototypeOf(MockAnthropic, actual.default);

  return {...actual, default: MockAnthropic};
});

const {POST} = await import("@/app/api/letters/analyze/route");

const readable = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests/fixtures/analysis/de-jobcenter-request.json"),
    "utf8",
  ),
) as {rawText: string; analysis: Record<string, unknown>};

const unreadable = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests/fixtures/analysis/unreadable-grey.json"),
    "utf8",
  ),
) as {rawText: string; analysis: {unreadable_reason: string}};

type Event = {event: string; data: Record<string, unknown>};

function chunks(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += size) parts.push(text.slice(i, i + size));
  return parts;
}

/** A stand-in for the SDK's message stream: emits text, then settles. */
function fakeStream(text: string, overrides: Record<string, unknown> = {}) {
  const onText: Array<(delta: string) => void> = [];

  return {
    on(event: string, callback: (delta: string) => void) {
      if (event === "text") onText.push(callback);
      return this;
    },
    async finalMessage() {
      for (const part of chunks(text, 13)) {
        for (const callback of onText) callback(part);
      }
      return {
        model: "claude-opus-5-5",
        stop_reason: "end_turn",
        stop_details: null,
        content: [{type: "text", text}],
        usage: {input_tokens: 10, output_tokens: 20},
        ...overrides,
      };
    },
  };
}

function request({
  type = "application/pdf",
  bytes = new Uint8Array([1, 2, 3, 4]),
  locale = "de",
  filename = "letter.pdf",
  omitFile = false,
}: {
  type?: string;
  bytes?: Uint8Array<ArrayBuffer>;
  locale?: string;
  filename?: string;
  omitFile?: boolean;
} = {}) {
  const form = new FormData();
  if (!omitFile) form.append("file", new Blob([bytes], {type}), filename);
  form.append("locale", locale);

  return new Request("http://localhost/api/letters/analyze", {
    method: "POST",
    body: form,
  });
}

async function collect(response: Response): Promise<Event[]> {
  const events: Event[] = [];
  for await (const message of readSse(response.body!)) {
    events.push(message as Event);
  }
  return events;
}

/** An SDK error instance without guessing its constructor signature. */
function sdkError(ctor: {prototype: object}): unknown {
  return Object.create(ctor.prototype);
}

beforeEach(() => {
  stream.mockReset();
});

describe("POST /api/letters/analyze - rejected uploads", () => {
  it.each([
    {label: "no file attached", options: {omitFile: true}, status: 400},
    {label: "an unsupported type", options: {type: "application/msword"}, status: 415},
    {label: "an empty file", options: {bytes: new Uint8Array(0)}, status: 400},
    {
      label: "a file over the size limit",
      options: {bytes: new Uint8Array(MAX_UPLOAD_BYTES + 1)},
      status: 413,
    },
  ])("rejects $label with $status", async ({options, status}) => {
    const response = await POST(request(options));

    expect(response.status).toBe(status);
    // Nothing invalid should ever reach the API and cost money.
    expect(stream).not.toHaveBeenCalled();
  });

  it("names the limit in the too-large message", async () => {
    const response = await POST(
      request({bytes: new Uint8Array(MAX_UPLOAD_BYTES + 1)}),
    );

    expect(await response.json()).toMatchObject({code: "too_large"});
  });
});

describe("POST /api/letters/analyze - a readable letter", () => {
  beforeEach(() => {
    stream.mockReturnValue(fakeStream(readable.rawText));
  });

  it("streams the summary before the result lands", async () => {
    const events = await collect(await POST(request()));

    const summaries = events.filter((e) => e.event === "summary");
    expect(summaries.length).toBeGreaterThan(1);

    // The deltas must reassemble into exactly the recorded summary.
    const assembled = summaries.map((e) => e.data.delta as string).join("");
    expect(assembled).toBe(readable.analysis.summary);

    // And they must all arrive before the result.
    const lastSummary = events.findLastIndex((e) => e.event === "summary");
    const resultAt = events.findIndex((e) => e.event === "result");
    expect(lastSummary).toBeLessThan(resultAt);
  });

  it("opens with a status event so the page can draw immediately", async () => {
    const events = await collect(await POST(request()));

    expect(events[0]).toMatchObject({
      event: "status",
      data: {phase: "reading", attempt: 1},
    });
  });

  it("ends with the validated analysis", async () => {
    const events = await collect(await POST(request()));
    const result = events.find((e) => e.event === "result");

    expect(result?.data.analysis).toEqual(readable.analysis);
    expect(result?.data.locale).toBe("de");
    expect(result?.data.usage).toEqual({inputTokens: 10, outputTokens: 20});
  });

  it("falls back to the default locale for an unknown one", async () => {
    const events = await collect(await POST(request({locale: "zz"})));

    expect(events.find((e) => e.event === "result")?.data.locale).toBe("en");
  });

  it("calls the API once when the first answer is good", async () => {
    await collect(await POST(request()));

    expect(stream).toHaveBeenCalledTimes(1);
  });

  it("sends an image as an image block and a PDF as a document block", async () => {
    await collect(await POST(request({type: "image/png", filename: "p.png"})));
    expect(stream.mock.calls[0][0].messages[0].content[0]).toMatchObject({
      type: "image",
      source: {media_type: "image/png"},
    });

    stream.mockClear();
    await collect(await POST(request({type: "application/pdf"})));
    expect(stream.mock.calls[0][0].messages[0].content[0]).toMatchObject({
      type: "document",
      source: {media_type: "application/pdf"},
    });
  });
});

describe("POST /api/letters/analyze - an unreadable scan", () => {
  it("asks for a retake instead of guessing", async () => {
    stream.mockReturnValue(fakeStream(unreadable.rawText));

    const events = await collect(await POST(request({type: "image/png"})));

    const retake = events.find((e) => e.event === "unreadable");
    expect(retake?.data.reason).toBe(unreadable.analysis.unreadable_reason);

    // Crucially, no result - a half-read letter must never be presented as an
    // analysis.
    expect(events.some((e) => e.event === "result")).toBe(false);
  });
});

describe("POST /api/letters/analyze - retrying", () => {
  it("retries once when the answer does not match the schema", async () => {
    stream
      .mockReturnValueOnce(fakeStream('{"readable": true, "summary": '))
      .mockReturnValueOnce(fakeStream(readable.rawText));

    const events = await collect(await POST(request()));

    expect(stream).toHaveBeenCalledTimes(2);
    expect(
      events.find((e) => e.event === "status" && e.data.phase === "retrying"),
    ).toBeTruthy();
    expect(events.find((e) => e.event === "result")?.data.analysis).toEqual(
      readable.analysis,
    );
  });

  it("gives up after the second bad answer rather than retrying forever", async () => {
    stream.mockReturnValue(fakeStream('{"not": "the schema"}'));

    const events = await collect(await POST(request()));

    expect(stream).toHaveBeenCalledTimes(2);
    expect(events.find((e) => e.event === "error")?.data.code).toBe(
      "invalid_result",
    );
    expect(events.some((e) => e.event === "result")).toBe(false);
  });

  it("flags a truncated answer as the reason for the retry", async () => {
    stream
      .mockReturnValueOnce(
        fakeStream('{"readable": true, "summary": "cut off', {
          stop_reason: "max_tokens",
        }),
      )
      .mockReturnValueOnce(fakeStream(readable.rawText));

    const events = await collect(await POST(request()));

    expect(
      events.find((e) => e.event === "status" && e.data.phase === "retrying")
        ?.data.reason,
    ).toBe("truncated");
  });
});

describe("POST /api/letters/analyze - failures", () => {
  it("does not retry a refusal", async () => {
    stream.mockReturnValue(
      fakeStream("", {
        stop_reason: "refusal",
        stop_details: {category: "cyber"},
      }),
    );

    const events = await collect(await POST(request()));

    expect(stream).toHaveBeenCalledTimes(1);
    expect(events.find((e) => e.event === "error")).toMatchObject({
      data: {code: "declined", category: "cyber"},
    });
  });

  it.each([
    {label: "a rejected key", ctor: AuthenticationError, code: "no_api_key"},
    {label: "a rate limit", ctor: RateLimitError, code: "rate_limited"},
  ])("reports $label as $code", async ({ctor, code}) => {
    stream.mockImplementation(() => {
      throw sdkError(ctor);
    });

    const events = await collect(await POST(request()));

    expect(events.find((e) => e.event === "error")?.data.code).toBe(code);
  });
});
