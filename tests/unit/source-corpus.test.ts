import {readFileSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {LETTER_TYPE_KEYS} from "@/lib/letter-analysis";
import {
  flattenSources,
  letterTypeKeys,
  type SourceManifest,
} from "@/lib/source-corpus";

const manifest: SourceManifest = JSON.parse(
  readFileSync(join(process.cwd(), "content/official-sources.json"), "utf8"),
);

describe("official source corpus", () => {
  it("covers ten letter types", () => {
    expect(manifest.letterTypes).toHaveLength(10);
  });

  it("matches the vocabulary Claude is allowed to classify into", () => {
    // If these drift, Claude can return a key that retrieval has no corpus
    // for, and every answer for that type silently comes back unsourced.
    const corpus = [...letterTypeKeys(manifest)].sort();
    const schema = LETTER_TYPE_KEYS.filter((key) => key !== "other").sort();

    expect(corpus).toEqual(schema);
  });

  it("gives every letter type both labels and at least one source", () => {
    for (const type of manifest.letterTypes) {
      expect(type.label_en, type.key).toBeTruthy();
      expect(type.label_de, type.key).toBeTruthy();
      expect(type.sources.length, type.key).toBeGreaterThan(0);
    }
  });

  it("names a publisher for every source", () => {
    for (const source of flattenSources(manifest)) {
      expect(source.publisher, source.url).toBeTruthy();
    }
  });

  it("uses only https URLs on official domains", () => {
    // Anything here is shown to a worried reader as an official source, so an
    // http URL or a random domain creeping in matters.
    const allowed = [
      "arbeitsagentur.de",
      "gesetze-im-internet.de",
      "mahngerichte.de",
      "deutsche-rentenversicherung.de",
      "bundesfinanzministerium.de",
      "rundfunkbeitrag.de",
    ];

    for (const source of flattenSources(manifest)) {
      const url = new URL(source.url);
      expect(url.protocol, source.url).toBe("https:");
      expect(
        allowed.some((domain) => url.host.endsWith(domain)),
        `${source.url} is not on an allow-listed official domain`,
      ).toBe(true);
    }
  });

  it("lists each URL once", () => {
    const urls = flattenSources(manifest).map((source) => source.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
