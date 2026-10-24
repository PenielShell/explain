import {describe, expect, it} from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

/**
 * Structural checks on the two message catalogues.
 *
 * A message with an unfilled placeholder does not throw - next-intl renders
 * the key path instead, so the reader sees "Auth.sentDetail" sitting in the
 * page and nothing anywhere reports a problem. The same silence applies when
 * one language loses a placeholder the other still has.
 */
type Tree = {[key: string]: string | Tree};

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();

  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }

  return out;
}

/**
 * The placeholder names a message expects.
 *
 * Only arguments at the top level of the message count. ICU `select` and
 * `plural` bodies contain nested braces whose labels are ordinary translated
 * words - `{locale, select, de {Deutsch} en {English}}` expects one argument,
 * `locale`, and "Deutsch" is text. A scanner that ignored nesting would read
 * those labels as placeholders and then report every translated branch as
 * drift between the two languages.
 *
 * Arguments can also carry a format, as in `{count, plural, ...}` or `{date,
 * date, long}`, so the name ends at the first comma.
 */
function placeholders(message: string): Set<string> {
  const names = new Set<string>();
  let depth = 0;

  for (let i = 0; i < message.length; i++) {
    const char = message[i];

    if (char === "}") {
      depth = Math.max(0, depth - 1);
      continue;
    }

    if (char !== "{") continue;

    if (depth === 0) {
      const name = message.slice(i + 1).match(/^\s*([A-Za-z0-9_]+)\s*(?:,|\})/);
      if (name) names.add(name[1]);
    }

    depth++;
  }

  return names;
}

const english = flatten(en as Tree);
const german = flatten(de as Tree);

describe("reading placeholders out of a message", () => {
  // Without these, a scanner that quietly found nothing would make the parity
  // check below pass for every catalogue, including a broken one.
  it("finds a plain argument", () => {
    expect([...placeholders("Sent to {email}.")]).toEqual(["email"]);
  });

  it("finds several", () => {
    expect([...placeholders("{email} has {minutes} minutes.")].sort()).toEqual([
      "email",
      "minutes",
    ]);
  });

  it("finds an argument that carries a format", () => {
    expect([...placeholders("Last updated {date, date, long}")]).toEqual([
      "date",
    ]);
  });

  it("ignores the labels inside a select", () => {
    expect([
      ...placeholders("{locale, select, de {Deutsch} other {Unknown}}"),
    ]).toEqual(["locale"]);
  });

  it("ignores the branches of a plural", () => {
    expect([
      ...placeholders("{count, plural, one {# letter} other {# letters}}"),
    ]).toEqual(["count"]);
  });

  it("finds nothing in a message with no arguments", () => {
    expect([...placeholders("Check your email")]).toEqual([]);
  });

  it("reads the real message this test was written for", () => {
    // The bug: this message gained {minutes} and the components kept passing
    // only {email}, so next-intl rendered the key path as body copy.
    expect([...(placeholders(english.get("Auth.sentDetail") ?? ""))].sort()).toEqual(
      ["email", "minutes"],
    );
  });
});

describe("the message catalogues", () => {
  it("have the same keys", () => {
    expect([...german.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("expect the same placeholders in both languages", () => {
    // A translation that drops {minutes} renders the key path instead of the
    // sentence, in that language only - so it survives every test written
    // against the other one.
    const drift: string[] = [];

    for (const [key, message] of english) {
      const other = german.get(key);
      if (other === undefined) continue;

      const mine = [...placeholders(message)].sort();
      const theirs = [...placeholders(other)].sort();

      if (mine.join(",") !== theirs.join(",")) {
        drift.push(`${key}: en {${mine}} vs de {${theirs}}`);
      }
    }

    expect(drift).toEqual([]);
  });

  it("leave no message empty", () => {
    const empty = [...english]
      .concat([...german])
      .filter(([, message]) => message.trim() === "")
      .map(([key]) => key);

    expect(empty).toEqual([]);
  });

  it("leave no unclosed placeholder", () => {
    const broken: string[] = [];

    for (const [key, message] of [...english, ...german]) {
      const opens = (message.match(/\{/g) ?? []).length;
      const closes = (message.match(/\}/g) ?? []).length;
      if (opens !== closes) broken.push(key);
    }

    expect(broken).toEqual([]);
  });
});
