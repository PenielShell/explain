import {readFileSync} from "node:fs";
import {join} from "node:path";
import {AuthenticationError, RateLimitError} from "@anthropic-ai/sdk";
import {beforeEach, describe, expect, it, vi} from "vitest";
import {MAX_UPLOAD_BYTES} from "@/lib/letter-analysis";
import {readSse} from "@/lib/sse-client";

const {stream, retrieve} = vi.hoisted(() => ({
  stream: vi.fn(),
  retrieve: vi.fn(),
}));

// Retrieval is mocked so a test can supply official passages, or none, without
// an embedding provider or a database.
vi.mock("@/lib/retrieval", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/retrieval")>();
  return {...actual, retrieveChunks: retrieve};
});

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

const CLASSIFICATION = {
  readable: true,
  unreadable_reason: null,
  letter_type_key: "buergergeld_mitwirkung",
  letter_type_label: "Aufforderung zur Mitwirkung",
  retrieval_query: "Frist Mitwirkung Jobcenter Einkommensnachweise",
};

function chunk(url: string, content = "Offizieller Hinweis zur Frist.") {
  return {
    id: crypto.randomUUID(),
    letter_type: "buergergeld_mitwirkung",
    content,
    url,
    publisher: "Bundesagentur für Arbeit",
    fetched_at: "2026-10-15T00:00:00.000Z",
    similarity: 0.82,
  };
}

/** Pass one returns the classification, pass two the analysis. */
function twoPass(analysisText: string, classification: unknown = CLASSIFICATION) {
  stream
    .mockReturnValueOnce(fakeStream(JSON.stringify(classification)))
    .mockReturnValueOnce(fakeStream(analysisText));
}

beforeEach(() => {
  stream.mockReset();
  retrieve.mockReset();
  // Default: nothing configured, which is the honest-degradation path.
  retrieve.mockResolvedValue({chunks: [], reason: "no_provider"});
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
    expect(retrieve).not.toHaveBeenCalled();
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
    twoPass(readable.rawText);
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
      data: {phase: "classifying"},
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

  it("makes exactly two calls: classify, then analyse", async () => {
    await collect(await POST(request()));

    expect(stream).toHaveBeenCalledTimes(2);
  });

  it("reports the letter type it identified", async () => {
    const events = await collect(await POST(request()));

    expect(events.find((e) => e.event === "classified")?.data).toMatchObject({
      letterType: "buergergeld_mitwirkung",
      label: "Aufforderung zur Mitwirkung",
    });
  });

  it("retrieves using the query the classifier produced", async () => {
    await collect(await POST(request()));

    expect(retrieve).toHaveBeenCalledWith({
      query: CLASSIFICATION.retrieval_query,
      letterType: "buergergeld_mitwirkung",
    });
  });

  it("retrieves across all types when the letter type is unknown", async () => {
    stream.mockReset();
    twoPass(readable.rawText, {...CLASSIFICATION, letter_type_key: "other"});

    await collect(await POST(request()));

    // `other` has no corpus of its own, so it must not filter by it.
    expect(retrieve).toHaveBeenCalledWith(
      expect.objectContaining({letterType: null}),
    );
  });

  it("sends an image as an image block and a PDF as a document block", async () => {
    await collect(await POST(request({type: "image/png", filename: "p.png"})));
    expect(stream.mock.calls[1][0].messages[0].content[0]).toMatchObject({
      type: "image",
      source: {media_type: "image/png"},
    });

    stream.mockReset();
    twoPass(readable.rawText);
    await collect(await POST(request({type: "application/pdf"})));
    expect(stream.mock.calls[1][0].messages[0].content[0]).toMatchObject({
      type: "document",
      source: {media_type: "application/pdf"},
    });
  });
});

describe("POST /api/letters/analyze - an unreadable scan", () => {
  it("asks for a retake instead of guessing", async () => {
    stream.mockReturnValueOnce(
      fakeStream(
        JSON.stringify({
          readable: false,
          unreadable_reason: unreadable.analysis.unreadable_reason,
          letter_type_key: "other",
          letter_type_label: null,
          retrieval_query: "",
        }),
      ),
    );

    const events = await collect(await POST(request({type: "image/png"})));

    const retake = events.find((e) => e.event === "unreadable");
    expect(retake?.data.reason).toBe(unreadable.analysis.unreadable_reason);

    // Crucially, no result - a half-read letter must never be presented as an
    // analysis.
    expect(events.some((e) => e.event === "result")).toBe(false);
  });

  it("bails after one call, before the expensive extraction", async () => {
    stream.mockReturnValueOnce(
      fakeStream(
        JSON.stringify({
          readable: false,
          unreadable_reason: "Zu dunkel.",
          letter_type_key: "other",
          letter_type_label: null,
          retrieval_query: "",
        }),
      ),
    );

    await collect(await POST(request({type: "image/png"})));

    expect(stream).toHaveBeenCalledTimes(1);
    expect(retrieve).not.toHaveBeenCalled();
  });
});

describe("POST /api/letters/analyze - retrying", () => {
  it("retries once when the answer does not match the schema", async () => {
    stream
      .mockReturnValueOnce(fakeStream(JSON.stringify(CLASSIFICATION)))
      .mockReturnValueOnce(fakeStream('{"readable": true, "summary": '))
      .mockReturnValueOnce(fakeStream(readable.rawText));

    const events = await collect(await POST(request()));

    expect(stream).toHaveBeenCalledTimes(3);
    expect(
      events.find((e) => e.event === "status" && e.data.phase === "retrying"),
    ).toBeTruthy();
    expect(events.find((e) => e.event === "result")?.data.analysis).toEqual(
      readable.analysis,
    );
  });

  it("gives up after the second bad answer rather than retrying forever", async () => {
    stream
      .mockReturnValueOnce(fakeStream(JSON.stringify(CLASSIFICATION)))
      .mockReturnValue(fakeStream('{"not": "the schema"}'));

    const events = await collect(await POST(request()));

    // One classification plus two analysis attempts.
    expect(stream).toHaveBeenCalledTimes(3);
    expect(events.find((e) => e.event === "error")?.data.code).toBe(
      "invalid_result",
    );
    expect(events.some((e) => e.event === "result")).toBe(false);
  });

  it("flags a truncated answer as the reason for the retry", async () => {
    stream
      .mockReturnValueOnce(fakeStream(JSON.stringify(CLASSIFICATION)))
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
    stream.mockReturnValueOnce(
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

describe("POST /api/letters/analyze - grounding in official sources", () => {
  const OFFICIAL = "https://www.gesetze-im-internet.de/sgb_1/__60.html";

  /** The recorded analysis, with citations attached to the first step. */
  function analysisCiting(urls: string[]) {
    return JSON.stringify({
      ...readable.analysis,
      grounded: urls.length > 0,
      sources_note: null,
      action_steps: (
        readable.analysis.action_steps as Array<{step: string}>
      ).map((step, index) => ({
        step: step.step,
        citations: index === 0 ? urls : [],
      })),
    });
  }

  it("passes retrieved passages to Claude and tells it to cite them", async () => {
    retrieve.mockResolvedValue({chunks: [chunk(OFFICIAL)], reason: null});
    twoPass(analysisCiting([OFFICIAL]));

    await collect(await POST(request()));

    const prompt = stream.mock.calls[1][0].messages[0].content[1].text;
    expect(prompt).toContain(OFFICIAL);
    expect(prompt).toContain("Cite them");
  });

  it("keeps a citation that was actually supplied", async () => {
    retrieve.mockResolvedValue({chunks: [chunk(OFFICIAL)], reason: null});
    twoPass(analysisCiting([OFFICIAL]));

    const events = await collect(await POST(request()));
    const analysis = events.find((e) => e.event === "result")?.data
      .analysis as {
      grounded: boolean;
      action_steps: Array<{citations: string[]}>;
    };

    expect(analysis.action_steps[0].citations).toEqual([OFFICIAL]);
    expect(analysis.grounded).toBe(true);
  });

  it("strips a citation that was never supplied", async () => {
    // The guard that matters. A URL recalled from memory renders identically
    // to a retrieved one, so the reader would have no way to tell that the
    // official-looking link behind their deadline was invented.
    retrieve.mockResolvedValue({chunks: [chunk(OFFICIAL)], reason: null});
    twoPass(analysisCiting(["https://example.gov/not-retrieved"]));

    const events = await collect(await POST(request()));
    const analysis = events.find((e) => e.event === "result")?.data
      .analysis as {
      grounded: boolean;
      action_steps: Array<{citations: string[]}>;
    };

    expect(analysis.action_steps[0].citations).toEqual([]);
    // And `grounded` is recomputed, so it cannot claim support that is gone.
    expect(analysis.grounded).toBe(false);
  });

  it("announces which sources it found", async () => {
    retrieve.mockResolvedValue({
      chunks: [chunk(OFFICIAL), chunk(OFFICIAL, "Zweiter Absatz.")],
      reason: null,
    });
    twoPass(analysisCiting([OFFICIAL]));

    const events = await collect(await POST(request()));

    expect(events.find((e) => e.event === "sources")?.data).toEqual({
      found: 2,
      reason: null,
      // Deduplicated: two chunks from one page is one source to the reader.
      urls: [OFFICIAL],
    });
  });

  it("tells Claude to answer unsourced when retrieval found nothing", async () => {
    retrieve.mockResolvedValue({chunks: [], reason: "no_match"});
    twoPass(analysisCiting([]));

    const events = await collect(await POST(request()));

    const prompt = stream.mock.calls[1][0].messages[0].content[1].text;
    expect(prompt).toContain("No official sources were found");
    expect(prompt).toContain("Do not cite anything from memory");

    expect(events.find((e) => e.event === "sources")?.data).toMatchObject({
      found: 0,
      reason: "no_match",
    });
  });

  it("reports why retrieval was unavailable rather than staying silent", async () => {
    retrieve.mockResolvedValue({chunks: [], reason: "no_provider"});
    twoPass(analysisCiting([]));

    const events = await collect(await POST(request()));
    const result = events.find((e) => e.event === "result")?.data;

    expect(result?.sources).toEqual({found: 0, reason: "no_provider"});
  });
});
