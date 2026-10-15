import {describe, expect, it} from "vitest";
import {routing} from "@/i18n/routing";

describe("locale routing", () => {
  it("includes the default locale in the locale list", () => {
    expect(routing.locales).toContain(routing.defaultLocale);
  });

  it("lists each locale once", () => {
    expect(new Set(routing.locales).size).toBe(routing.locales.length);
  });

  it("uses lowercase BCP 47 language subtags", () => {
    for (const locale of routing.locales) {
      expect(locale, `${locale} is not a bare lowercase language subtag`).toMatch(
        /^[a-z]{2,3}$/,
      );
    }
  });

  it("defaults to English, with German available", () => {
    // Guards the product decision, so a reordering doesn't silently change
    // which language an un-negotiated visitor lands on.
    expect(routing.defaultLocale).toBe("en");
    expect(routing.locales).toContain("de");
  });
});
