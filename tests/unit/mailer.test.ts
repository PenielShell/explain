import {afterEach, describe, expect, it} from "vitest";
import {isMailerConfigured, isUsingTestSender, renderReminder} from "@/lib/mailer";

const original = {...process.env};

afterEach(() => {
  process.env = {...original};
});

describe("isMailerConfigured", () => {
  it("needs both a key and a sender", () => {
    process.env.RESEND_API_KEY = "re_test";
    delete process.env.REMINDER_FROM;
    expect(isMailerConfigured()).toBe(false);

    process.env.REMINDER_FROM = "reminders@example.de";
    expect(isMailerConfigured()).toBe(true);
  });
});

describe("isUsingTestSender", () => {
  it("flags Resend's shared test domain", () => {
    // It only delivers to the account owner, so every other reader silently
    // gets nothing.
    process.env.REMINDER_FROM = "onboarding@resend.dev";
    expect(isUsingTestSender()).toBe(true);
  });

  it("sees through the `Name <addr>` form", () => {
    // The warning has to survive a display name, or wrapping the test address
    // in one would silently turn it off.
    process.env.REMINDER_FROM = "Explain <onboarding@resend.dev>";
    expect(isUsingTestSender()).toBe(true);
  });

  it("accepts a verified sender written the same way", () => {
    process.env.REMINDER_FROM = "Explain <reminders@mail.iexplain.xyz>";
    expect(isUsingTestSender()).toBe(false);
  });

  it("accepts a real sending domain", () => {
    process.env.REMINDER_FROM = "reminders@explain.de";
    expect(isUsingTestSender()).toBe(false);
  });

  it("is false when no sender is set at all", () => {
    delete process.env.REMINDER_FROM;
    expect(isUsingTestSender()).toBe(false);
  });
});

describe("renderReminder", () => {
  const args = {
    days: 7,
    dueOn: "2026-10-28",
    sender: "Jobcenter Musterstadt",
    reference: "1234/567890",
    what: "Einkommensnachweise nachreichen",
    url: "https://example.de/de/letters/abc",
  };

  it("writes in German for a German reader", () => {
    const {subject, text} = renderReminder("de", args);

    expect(subject).toContain("7");
    expect(text).toContain("Jobcenter Musterstadt");
    expect(text).toContain("1234/567890");
    expect(text).toContain(args.url);
  });

  it("writes in English otherwise", () => {
    const {subject, text} = renderReminder("en", args);

    expect(subject.toLowerCase()).toContain("deadline");
    expect(text).toContain("Reference: 1234/567890");
  });

  it("leaves out lines the letter does not provide", () => {
    const {text} = renderReminder("en", {...args, sender: null, reference: null});

    expect(text).not.toContain("From:");
    expect(text).not.toContain("Reference:");
  });

  it("always says the date came from an automated reading", () => {
    // The reminder must not be mistaken for the authority's own notice.
    expect(renderReminder("en", args).text).toContain("automated");
    expect(renderReminder("de", args).text).toContain("automatische");
  });
});
