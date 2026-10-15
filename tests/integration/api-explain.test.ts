import {
  AuthenticationError,
  APIConnectionError,
  BadRequestError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import {beforeEach, describe, expect, it, vi} from "vitest";
import {
  expectedExplanation,
  fixtureSlugs,
  loadFixture,
} from "../support/claude-fixtures";

// `vi.hoisted` so the spy exists before the mock factory runs.
const {create} = vi.hoisted(() => ({create: vi.fn()}));

vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();

  function MockAnthropic() {
    return {beta: {messages: {create}}};
  }

  // The route narrows failures with `error instanceof Anthropic.XError`, so the
  // stub constructor has to expose the SDK's static error classes too. They are
  // non-enumerable, so Object.assign misses them - chaining the prototype picks
  // up every static instead. Spreading `actual` keeps the named exports real.
  Object.setPrototypeOf(MockAnthropic, actual.default);

  return {...actual, default: MockAnthropic};
});

const {GET, POST} = await import("@/app/api/explain/route");

function post(body: unknown, raw?: string) {
  return new Request("http://localhost/api/explain", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: raw ?? JSON.stringify(body),
  });
}

/** An SDK error instance without guessing its constructor signature. */
function sdkError(ctor: {prototype: object}): unknown {
  return Object.create(ctor.prototype);
}

beforeEach(() => {
  create.mockReset();
});

describe("GET /api/explain", () => {
  it("reports the configured model without calling the API", async () => {
    const body = await (await GET()).json();

    expect(body).toMatchObject({ok: true, keyConfigured: true, model: "claude-opus-5-5"});
    expect(create).not.toHaveBeenCalled();
  });
});

describe("POST /api/explain - input validation", () => {
  it.each([
    {label: "a body that is not JSON", body: undefined, raw: "not json", status: 400},
    {label: "a missing text field", body: {}, raw: undefined, status: 400},
    {label: "an empty text field", body: {text: "   "}, raw: undefined, status: 400},
    {label: "a non-string text field", body: {text: 42}, raw: undefined, status: 400},
    {
      label: "text over the character limit",
      body: {text: "x".repeat(20_001)},
      raw: undefined,
      status: 413,
    },
  ])("rejects $label with $status", async ({body, raw, status}) => {
    const response = await POST(post(body, raw));

    expect(response.status).toBe(status);
    // Nothing invalid should ever reach the API and cost money.
    expect(create).not.toHaveBeenCalled();
  });
});

describe("POST /api/explain - recorded responses", () => {
  it.each(fixtureSlugs())("replays the %s fixture", async (slug) => {
    const fixture = loadFixture(slug);
    create.mockResolvedValue(fixture.response);

    const response = await POST(
      post({text: fixture.request.text, locale: fixture.request.locale}),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.explanation).toBe(expectedExplanation(fixture));
    expect(body.locale).toBe(fixture.request.locale);
    expect(body.model).toBe(fixture.response.model);
    expect(body.usage).toEqual({
      inputTokens: fixture.response.usage.input_tokens,
      outputTokens: fixture.response.usage.output_tokens,
    });
  });

  it("does not leak the thinking block into the explanation", async () => {
    const fixture = loadFixture("de-missing-income-proof");
    const thinking = fixture.response.content.find(
      (block) => block.type === "thinking",
    );
    create.mockResolvedValue(fixture.response);

    const body = await (
      await POST(post({text: fixture.request.text, locale: "de"}))
    ).json();

    expect(thinking, "fixture should contain a thinking block").toBeTruthy();
    expect(body.explanation).not.toContain("thinking");
    for (const block of fixture.response.content) {
      if (block.type === "thinking" && block.thinking) {
        expect(body.explanation).not.toContain(block.thinking);
      }
    }
  });
});

describe("POST /api/explain - the request it sends", () => {
  beforeEach(() => {
    create.mockResolvedValue(loadFixture("en-address-proof").response);
  });

  it("pins the model, effort and refusal fallbacks", async () => {
    await POST(post({text: "A letter.", locale: "en"}));

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "claude-opus-5-5",
        max_tokens: 4096,
        output_config: {effort: "medium"},
        fallbacks: "default",
        betas: ["server-side-fallback-2026-07-01"],
      }),
    );
  });

  it("omits the thinking parameter, which Opus 5.5 rejects", async () => {
    await POST(post({text: "A letter.", locale: "en"}));

    expect(create.mock.calls[0][0]).not.toHaveProperty("thinking");
  });

  it("asks for the reply in the requested locale", async () => {
    await POST(post({text: "A letter.", locale: "de"}));

    expect(create.mock.calls[0][0].messages[0].content).toContain('"de"');
  });

  it("falls back to the default locale for an unknown one", async () => {
    const body = await (
      await POST(post({text: "A letter.", locale: "zz"}))
    ).json();

    expect(body.locale).toBe("en");
    expect(create.mock.calls[0][0].messages[0].content).toContain('"en"');
  });

  it("passes the letter through unchanged", async () => {
    await POST(post({text: "Aktenzeichen 1234/567890.", locale: "de"}));

    expect(create.mock.calls[0][0].messages[0].content).toContain(
      "Aktenzeichen 1234/567890.",
    );
  });
});

describe("POST /api/explain - failures", () => {
  it("returns 422 when a classifier declines", async () => {
    create.mockResolvedValue({
      ...loadFixture("en-address-proof").response,
      stop_reason: "refusal",
      stop_details: {category: "cyber"},
      content: [],
    });

    const response = await POST(post({text: "A letter.", locale: "en"}));

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({category: "cyber"});
  });

  it.each([
    {label: "a rejected key", ctor: AuthenticationError, status: 500},
    {label: "a rejected request", ctor: BadRequestError, status: 400},
    {label: "a rate limit", ctor: RateLimitError, status: 429},
    {label: "an unreachable API", ctor: APIConnectionError, status: 502},
  ])("maps $label to $status", async ({ctor, status}) => {
    create.mockRejectedValue(sdkError(ctor));

    const response = await POST(post({text: "A letter.", locale: "en"}));

    expect(response.status).toBe(status);
  });
});
