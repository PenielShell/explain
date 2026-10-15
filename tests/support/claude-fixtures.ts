import {readFileSync, readdirSync} from "node:fs";
import {join} from "node:path";

const FIXTURE_DIR = join(process.cwd(), "tests/fixtures/claude");

export type ClaudeFixture = {
  slug: string;
  description: string;
  recordedAt: string;
  request: {locale: string; text: string};
  // The full Messages API response as recorded.
  response: {
    model: string;
    stop_reason: string;
    stop_details: {category?: string | null} | null;
    content: Array<{type: string; text?: string; thinking?: string}>;
    usage: {input_tokens: number; output_tokens: number};
  };
};

export function fixtureSlugs(): string[] {
  return readdirSync(FIXTURE_DIR)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
}

export function loadFixture(slug: string): ClaudeFixture {
  return JSON.parse(readFileSync(join(FIXTURE_DIR, `${slug}.json`), "utf8"));
}

/** The text the route should surface: text blocks only, thinking excluded. */
export function expectedExplanation(fixture: ClaudeFixture): string {
  return fixture.response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n")
    .trim();
}
