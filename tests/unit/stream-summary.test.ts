import {readFileSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {extractSummaryProgress} from "@/lib/stream-summary";

const fixture = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests/fixtures/analysis/de-jobcenter-request.json"),
    "utf8",
  ),
) as {rawText: string; analysis: {summary: string}};

function chunk(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += size) parts.push(text.slice(i, i + size));
  return parts;
}

describe("extractSummaryProgress", () => {
  it("returns null before the summary field appears", () => {
    expect(extractSummaryProgress('{"readable": true, "unrea')).toBeNull();
  });

  it("reports an empty, incomplete summary as soon as it opens", () => {
    expect(extractSummaryProgress('{"summary":"')).toEqual({
      text: "",
      complete: false,
    });
  });

  it("decodes text as it arrives", () => {
    expect(extractSummaryProgress('{"summary":"Das Jobcenter')).toEqual({
      text: "Das Jobcenter",
      complete: false,
    });
  });

  it("marks the field complete at the closing quote", () => {
    expect(
      extractSummaryProgress('{"summary":"All done","sender":"X"}'),
    ).toEqual({text: "All done", complete: true});
  });

  it("is not fooled by an escaped quote inside the summary", () => {
    const progress = extractSummaryProgress(
      '{"summary":"They call it a \\"Bescheid\\".","sender":"X"}',
    );

    expect(progress).toEqual({
      text: 'They call it a "Bescheid".',
      complete: true,
    });
  });

  it("decodes escape sequences", () => {
    expect(
      extractSummaryProgress('{"summary":"Line one\\nLine two","x":1}')?.text,
    ).toBe("Line one\nLine two");
  });

  it("holds back a backslash split across chunks", () => {
    // The chunk boundary landed between `\` and `n`; emitting the lone
    // backslash would show the reader a stray character.
    expect(extractSummaryProgress('{"summary":"Line one\\')?.text).toBe(
      "Line one",
    );
  });

  it("holds back an incomplete unicode escape", () => {
    expect(extractSummaryProgress('{"summary":"Gru\\u00')?.text).toBe("Gru");
  });

  it("builds the recorded summary exactly, fed in small chunks", () => {
    // The real thing: replay a recorded response a few characters at a time
    // and confirm the streamed text never diverges from the final value.
    let buffer = "";
    let last = "";

    for (const part of chunk(fixture.rawText, 7)) {
      buffer += part;
      const progress = extractSummaryProgress(buffer);
      if (!progress) continue;

      // Streamed text must only ever grow, and always be a prefix of the final
      // summary - never a wrong character the reader sees and we then retract.
      expect(progress.text.length).toBeGreaterThanOrEqual(last.length);
      expect(fixture.analysis.summary.startsWith(progress.text)).toBe(true);
      last = progress.text;
    }

    expect(last).toBe(fixture.analysis.summary);
    expect(extractSummaryProgress(buffer)?.complete).toBe(true);
  });
});
