import {describe, expect, it} from "vitest";
import {MAGIC_LINK_TTL_MINUTES, isLinkExpired} from "@/lib/auth-links";

const NOW = Date.parse("2026-10-24T12:00:00Z");
const minutesAgo = (minutes: number) => String(NOW - minutes * 60_000);

describe("isLinkExpired", () => {
  it("accepts a link just sent", () => {
    expect(isLinkExpired(minutesAgo(0), NOW)).toBe(false);
  });

  it("accepts a link inside the window", () => {
    expect(isLinkExpired(minutesAgo(MAGIC_LINK_TTL_MINUTES - 1), NOW)).toBe(
      false,
    );
  });

  it("accepts a link at exactly the window", () => {
    // The boundary belongs to the reader: a link that is precisely as old as
    // the limit has not yet outlived it.
    expect(isLinkExpired(minutesAgo(MAGIC_LINK_TTL_MINUTES), NOW)).toBe(false);
  });

  it("rejects a link past the window", () => {
    expect(isLinkExpired(minutesAgo(MAGIC_LINK_TTL_MINUTES + 1), NOW)).toBe(
      true,
    );
  });

  it("rejects a link from hours ago", () => {
    expect(isLinkExpired(minutesAgo(600), NOW)).toBe(true);
  });

  describe("falls through to Supabase rather than rejecting", () => {
    // Every one of these is a case where this app cannot tell, so it must not
    // be the one to say no. Supabase still holds the real expiry.
    it.each([
      {label: "no stamp at all", value: null},
      {label: "an empty stamp", value: ""},
      {label: "a non-numeric stamp", value: "yesterday"},
      {label: "a zero stamp", value: "0"},
      {label: "a negative stamp", value: "-1000"},
      {label: "a stamp in the future, from a clock disagreement", value: String(NOW + 60_000)},
    ])("$label", ({value}) => {
      expect(isLinkExpired(value, NOW)).toBe(false);
    });
  });

  it("is a sane window", () => {
    // Guards a careless edit: long enough to find the email, short enough to
    // be worth having.
    expect(MAGIC_LINK_TTL_MINUTES).toBeGreaterThanOrEqual(5);
    expect(MAGIC_LINK_TTL_MINUTES).toBeLessThanOrEqual(60);
  });
});
