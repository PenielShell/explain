import {existsSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {routing} from "@/i18n/routing";
import {
  MESSAGES_DIR,
  icuArguments,
  keyPaths,
  loadCatalogue,
  valueAt,
} from "../support/messages";

const DEFAULT = routing.defaultLocale;
const OTHER_LOCALES = routing.locales.filter((locale) => locale !== DEFAULT);

describe("message catalogues", () => {
  it("has a catalogue for every configured locale", () => {
    for (const locale of routing.locales) {
      expect(
        existsSync(join(MESSAGES_DIR, `${locale}.json`)),
        `messages/${locale}.json is missing`,
      ).toBe(true);
    }
  });

  it("ships no catalogue for a locale that is not configured", () => {
    // Catches a locale removed from routing.ts but left in messages/, which
    // would otherwise sit around drifting.
    const shipped = readdirSync(MESSAGES_DIR)
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.replace(/\.json$/, ""));

    expect([...shipped].sort()).toEqual([...routing.locales].sort());
  });

  describe.each(OTHER_LOCALES)("%s", (locale) => {
    const base = loadCatalogue(DEFAULT);
    const translated = loadCatalogue(locale);
    const baseKeys = keyPaths(base);
    const translatedKeys = keyPaths(translated);

    it(`defines every key that ${DEFAULT} defines`, () => {
      const missing = baseKeys.filter((key) => !translatedKeys.includes(key));
      expect(missing, `missing keys in ${locale}.json`).toEqual([]);
    });

    it(`defines no key that ${DEFAULT} lacks`, () => {
      const extra = translatedKeys.filter((key) => !baseKeys.includes(key));
      expect(extra, `unexpected keys in ${locale}.json`).toEqual([]);
    });

    it("leaves no message blank", () => {
      const blank = translatedKeys.filter((key) => {
        const value = valueAt(translated, key);
        return typeof value !== "string" || value.trim() === "";
      });
      expect(blank, `blank messages in ${locale}.json`).toEqual([]);
    });

    it(`takes the same ICU arguments as ${DEFAULT}`, () => {
      // A translator renaming {count} to {anzahl} makes next-intl throw at
      // render time, in that locale only. This catches it at build time.
      const mismatched = baseKeys
        .map((key) => {
          const baseValue = valueAt(base, key);
          const translatedValue = valueAt(translated, key);
          if (typeof baseValue !== "string" || typeof translatedValue !== "string") {
            return null;
          }
          const expected = icuArguments(baseValue);
          const actual = icuArguments(translatedValue);
          return expected.join() === actual.join()
            ? null
            : {key, expected, actual};
        })
        .filter((entry) => entry !== null);

      expect(mismatched).toEqual([]);
    });
  });
});
