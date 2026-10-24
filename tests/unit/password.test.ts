import {describe, expect, it} from "vitest";
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  checkPassword,
  looksLikeEmail,
} from "@/lib/password";

describe("checkPassword", () => {
  it("accepts an ordinary password", () => {
    expect(checkPassword("korrekt-pferd-batterie")).toBeNull();
  });

  it("accepts one exactly at the minimum", () => {
    expect(checkPassword("a".repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it("rejects one a character short", () => {
    expect(checkPassword("a".repeat(MIN_PASSWORD_LENGTH - 1))).toBe("tooShort");
  });

  it("rejects an empty password", () => {
    expect(checkPassword("")).toBe("tooShort");
  });

  describe("the bcrypt ceiling", () => {
    it("accepts one exactly at the limit", () => {
      expect(checkPassword("a".repeat(MAX_PASSWORD_BYTES))).toBeNull();
    });

    it("rejects one byte over", () => {
      expect(checkPassword("a".repeat(MAX_PASSWORD_BYTES + 1))).toBe("tooLong");
    });

    it("counts bytes, not characters", () => {
      // 40 umlauts are 40 characters but 80 bytes, which bcrypt would silently
      // cut to 72 - so the password stored is not the one chosen.
      const umlauts = "ü".repeat(40);

      expect(umlauts.length).toBeLessThan(MAX_PASSWORD_BYTES);
      expect(new TextEncoder().encode(umlauts).length).toBeGreaterThan(
        MAX_PASSWORD_BYTES,
      );
      expect(checkPassword(umlauts)).toBe("tooLong");
    });

    it("counts an emoji as four bytes", () => {
      expect(checkPassword("🔑".repeat(19))).toBe("tooLong");
    });
  });

  describe("passwords too common to allow", () => {
    it.each([
      "password",
      "password123",
      "12345678",
      "geheim123",
      "iloveyou",
    ])("rejects %s", (password) => {
      expect(checkPassword(password)).toBe("tooCommon");
    });

    it("ignores case, since capitalising one changes nothing", () => {
      expect(checkPassword("PassWord123")).toBe("tooCommon");
    });

    it("checks length first, so a short common one reads as short", () => {
      // "letmein" is both, and being told the length is the actionable half.
      expect(checkPassword("letmein")).toBe("tooShort");
    });
  });

  it("keeps surrounding spaces, which are part of the password", () => {
    // Trimming would quietly change what someone chose, and lock them out
    // next time if the other end did not trim identically.
    expect(checkPassword("  spaces  ")).toBeNull();
  });
});

describe("looksLikeEmail", () => {
  it.each(["a@b.de", "reader@example.org", "o'brien+tag@sub.domain.co.uk"])(
    "accepts %s",
    (email) => {
      expect(looksLikeEmail(email)).toBe(true);
    },
  );

  it.each(["", "nope", "no@domain", "no domain@example.com", "@example.com"])(
    "rejects %s",
    (email) => {
      expect(looksLikeEmail(email)).toBe(false);
    },
  );
});
