import {describe, expect, it} from "vitest";
import {classifyConfirmError} from "@/lib/auth-error";

describe("classifying a failed sign-in callback", () => {
  it.each([
    "Email link is invalid or has expired",
    "Token has expired or is invalid",
  ])("treats %s as expired", (message) => {
    expect(classifyConfirmError(message)).toBe("expired");
  });

  it("treats a missing verifier as the wrong browser", () => {
    // The real message Supabase returns when the cookie is not there.
    expect(
      classifyConfirmError(
        "PKCE code verifier not found in storage. This can happen if the auth flow was initiated in a different browser or device.",
      ),
    ).toBe("browser");
  });

  it.each([
    "code verifier mismatch",
    "invalid code verifier",
    "The code verifier does not match the code challenge",
  ])("does NOT treat %s as the wrong browser", (message) => {
    // A verifier that is present but wrong means the reader is in the right
    // browser holding a superseded link - which happens after requesting
    // several. Telling them to switch browser would be useless; the generic
    // message tells them to request a new one, which is the fix.
    expect(classifyConfirmError(message)).toBe("link");
  });

  it("falls back to the generic case for anything unrecognised", () => {
    expect(classifyConfirmError("Database error granting user")).toBe("link");
    expect(classifyConfirmError("")).toBe("link");
  });

  it("prefers expired when a message mentions both", () => {
    // Order matters: expiry is the actionable one, and a fresh link fixes it.
    expect(
      classifyConfirmError("verifier not found; link has expired"),
    ).toBe("expired");
  });
});
