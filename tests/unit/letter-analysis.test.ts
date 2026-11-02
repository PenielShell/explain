import {readFileSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {
  MAX_UPLOAD_BYTES,
  letterAnalysisSchema,
  validateUpload,
} from "@/lib/letter-analysis";

const ANALYSIS_DIR = join(process.cwd(), "tests/fixtures/analysis");

describe("validateUpload", () => {
  it.each([
    {label: "a JPEG", type: "image/jpeg", size: 1024, expected: null},
    {label: "a PNG", type: "image/png", size: 1024, expected: null},
    {label: "a WebP", type: "image/webp", size: 1024, expected: null},
    {label: "a PDF", type: "application/pdf", size: 1024, expected: null},
  ])("accepts $label", ({type, size, expected}) => {
    expect(validateUpload({type, size})).toBe(expected);
  });

  it.each([
    {label: "a HEIC the browser never converted", type: "image/heic"},
    {label: "a Word document", type: "application/msword"},
    {label: "no type at all", type: ""},
  ])("rejects $label", ({type}) => {
    expect(validateUpload({type, size: 1024})).toBe("badType");
  });

  it("rejects an empty file", () => {
    expect(validateUpload({type: "image/png", size: 0})).toBe("empty");
  });

  it("accepts a file exactly on the limit", () => {
    expect(validateUpload({type: "image/png", size: MAX_UPLOAD_BYTES})).toBeNull();
  });

  it("rejects a file one byte over the limit", () => {
    expect(validateUpload({type: "image/png", size: MAX_UPLOAD_BYTES + 1})).toBe(
      "tooLarge",
    );
  });

  it("checks the type before the size, so the reader hears the real problem", () => {
    expect(validateUpload({type: "video/mp4", size: MAX_UPLOAD_BYTES * 10})).toBe(
      "badType",
    );
  });
});

describe("letterAnalysisSchema", () => {
  const recorded = readdirSync(ANALYSIS_DIR).filter((name) =>
    name.endsWith(".json"),
  );

  it("has recorded fixtures to check against", () => {
    expect(recorded.length).toBeGreaterThan(0);
  });

  it.each(recorded)("accepts the recorded %s", (name) => {
    const fixture = JSON.parse(
      readFileSync(join(ANALYSIS_DIR, name), "utf8"),
    ) as {analysis: unknown; rawText: string};

    expect(letterAnalysisSchema.safeParse(fixture.analysis).success).toBe(true);
    // The route parses rawText, so that has to validate too.
    expect(
      letterAnalysisSchema.safeParse(JSON.parse(fixture.rawText)).success,
    ).toBe(true);
  });

  it("requires every field, so a partial object is rejected", () => {
    expect(letterAnalysisSchema.safeParse({readable: true}).success).toBe(false);
  });

  it("rejects an unknown urgency level", () => {
    const base = JSON.parse(
      readFileSync(join(ANALYSIS_DIR, "de-jobcenter-request.json"), "utf8"),
    ).analysis;

    expect(
      letterAnalysisSchema.safeParse({...base, urgency: "extremely"}).success,
    ).toBe(false);
  });

  it("rejects an invented risk flag", () => {
    const base = JSON.parse(
      readFileSync(join(ANALYSIS_DIR, "de-jobcenter-request.json"), "utf8"),
    ).analysis;

    expect(
      letterAnalysisSchema.safeParse({...base, risk_flags: ["doom"]}).success,
    ).toBe(false);
  });

  it("allows null for everything the letter may not state", () => {
    const parsed = letterAnalysisSchema.safeParse({
      readable: true,
      unreadable_reason: null,
      letter_text: "Dear Sir, this is the letter.",
      summary: "A short letter.",
      sender: null,
      letter_type: null,
      urgency: "none",
      deadline_date: null,
      deadline_description: null,
      amount_value: null,
      amount_currency: null,
      reference_number: null,
      action_steps: [],
      risk_flags: [],
      grounded: false,
      sources_note: "No official source covers this letter type.",
    });

    expect(parsed.success).toBe(true);
  });
});
