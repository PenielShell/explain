import {describe, expect, it} from "vitest";
import {decodeEntities, htmlToText} from "@/lib/html-text";

describe("decodeEntities", () => {
  it("decodes the numeric entities gesetze-im-internet.de serves", () => {
    // The bug this function exists for: these pages encode every non-ASCII
    // character, so a raw `includes("Säumniszuschläge")` fails on a page that
    // is perfectly correct.
    expect(decodeEntities("S&#228;umniszuschl&#228;ge")).toBe(
      "Säumniszuschläge",
    );
    expect(decodeEntities("&#167; 60 SGB I")).toBe("§ 60 SGB I");
  });

  it("decodes hex and named entities", () => {
    expect(decodeEntities("&#xA7; 1")).toBe("§ 1");
    expect(decodeEntities("Gr&uuml;&szlig;e &amp; Dank")).toBe("Grüße & Dank");
  });

  it("leaves an unknown entity alone rather than mangling it", () => {
    expect(decodeEntities("&notarealentity; x")).toBe("&notarealentity; x");
  });
});

describe("htmlToText", () => {
  it("drops scripts, styles and navigation furniture", () => {
    const html = `
      <nav>Menu Home Kontakt</nav>
      <script>var tracking = 1;</script>
      <style>.a{color:red}</style>
      <p>Die Frist beträgt einen Monat.</p>
      <footer>Impressum</footer>`;

    const text = htmlToText(html);

    expect(text).toContain("Die Frist beträgt einen Monat.");
    expect(text).not.toContain("tracking");
    expect(text).not.toContain("color:red");
    expect(text).not.toContain("Menu");
    expect(text).not.toContain("Impressum");
  });

  it("separates paragraphs with a blank line, which the chunker relies on", () => {
    // Not cosmetic: chunkText splits paragraphs on /\n{2,}/. If extraction
    // emitted single newlines, every page would arrive as one giant paragraph
    // and get hard-sliced mid-sentence instead.
    expect(htmlToText("<p>Erster Satz.</p><p>Zweiter Satz.</p>")).toBe(
      "Erster Satz.\n\nZweiter Satz.",
    );
  });

  it("separates list items", () => {
    const text = htmlToText("<ul><li>Eins</li><li>Zwei</li></ul>");

    expect(text.split("\n").filter(Boolean)).toEqual(["Eins", "Zwei"]);
  });

  it("collapses runs of whitespace and non-breaking spaces", () => {
    expect(htmlToText("<p>a &nbsp; &nbsp;  b</p>")).toBe("a b");
  });

  it("removes comments", () => {
    expect(htmlToText("<p>sichtbar<!-- versteckt --></p>")).toBe("sichtbar");
  });

  it("hands the chunker paragraph boundaries it can actually see", () => {
    const text = htmlToText(
      "<p>Absatz eins.</p><p>Absatz zwei.</p><p>Absatz drei.</p>",
    );

    expect(text.split(/\n{2,}/)).toEqual([
      "Absatz eins.",
      "Absatz zwei.",
      "Absatz drei.",
    ]);
  });

  it("decodes entities inside the extracted text", () => {
    expect(htmlToText("<p>&#167; 66 Folgen fehlender Mitwirkung</p>")).toBe(
      "§ 66 Folgen fehlender Mitwirkung",
    );
  });
});
