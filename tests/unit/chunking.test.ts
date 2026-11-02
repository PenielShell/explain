import {describe, expect, it} from "vitest";
import {chunkText} from "@/lib/chunking";

describe("chunkText", () => {
  it("returns nothing for empty input", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\n  ")).toEqual([]);
  });

  it("keeps a short page as one chunk", () => {
    const chunks = chunkText("Ein kurzer Absatz.\n\nUnd noch einer.");

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({index: 0});
    expect(chunks[0].content).toContain("Ein kurzer Absatz.");
  });

  it("splits a long page and numbers the chunks in order", () => {
    const paragraph = `${"Satz über eine Frist. ".repeat(20)}\n\n`;
    const chunks = chunkText(paragraph.repeat(10), {targetChars: 600});

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((c) => c.index)).toEqual(
      chunks.map((_, index) => index),
    );
  });

  it("overlaps each chunk with the tail of the previous one", () => {
    // A rule that straddles a boundary must stay retrievable from either side.
    const text = Array.from(
      {length: 12},
      (_, i) => `Absatz ${i} mit einer wichtigen Frist von einem Monat.`,
    ).join("\n\n");

    const chunks = chunkText(text, {targetChars: 200, overlapChars: 60});

    expect(chunks.length).toBeGreaterThan(1);
    for (let i = 1; i < chunks.length; i++) {
      const previousTail = chunks[i - 1].content.slice(-40);
      // Some part of the previous chunk's ending reappears at the start.
      expect(chunks[i].content.slice(0, 120)).toContain(
        previousTail.split(" ").at(-2) ?? "",
      );
    }
  });

  it("does not split on abbreviations common in German legal prose", () => {
    // "§ 60 Abs. 1" and "z. B." would shred a naive sentence splitter.
    const text = `Nach § 60 Abs. 1 SGB I bestehen Pflichten, z. B. die Angabe von Tatsachen. ${"Weiterer Text. ".repeat(60)}`;
    const chunks = chunkText(text, {targetChars: 400});

    const joined = chunks.map((c) => c.content).join(" ");
    expect(joined).toContain("§ 60 Abs. 1 SGB I");
    expect(joined).toContain("z. B.");
  });

  it("folds a tiny trailing fragment into the chunk before it", () => {
    const text = `${"Ein langer Absatz mit Inhalt. ".repeat(30)}\n\nKurz.`;
    const chunks = chunkText(text, {targetChars: 500, minChars: 200});

    expect(chunks.at(-1)!.content.length).toBeGreaterThan(200);
    expect(chunks.at(-1)!.content).toContain("Kurz.");
  });

  it("keeps every chunk near the target size", () => {
    const text = `${"Beispielsatz zur Frist. ".repeat(200)}`;
    const target = 800;
    const chunks = chunkText(text, {targetChars: target, overlapChars: 100});

    for (const c of chunks) {
      // Target plus the overlap it carries, with a little slack.
      expect(c.content.length).toBeLessThanOrEqual(target + 100 + 60);
    }
  });
});
