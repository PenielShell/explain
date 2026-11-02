import {readFileSync} from "node:fs";
import {join} from "node:path";
import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {NextIntlClientProvider} from "next-intl";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import LetterResult from "@/components/letter-result";
import type {LetterAnalysis} from "@/lib/letter-analysis";
import en from "../../messages/en.json";

const recorded = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests/fixtures/analysis/de-jobcenter-request.json"),
    "utf8",
  ),
).analysis as LetterAnalysis;

// The deadline card is relative to today, so pin the clock.
const TODAY = new Date("2026-10-21T09:00:00Z");

function renderResult(overrides: Partial<LetterAnalysis> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <LetterResult analysis={{...recorded, ...overrides}} />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({now: TODAY, toFake: ["Date"]});
});

afterEach(() => {
  vi.useRealTimers();
});

describe("LetterResult", () => {
  it("shows the sender, type and summary", () => {
    renderResult();

    expect(screen.getByText(recorded.sender!)).toBeTruthy();
    expect(screen.getByText(recorded.letter_type!)).toBeTruthy();
    expect(screen.getByText(recorded.summary)).toBeTruthy();
  });

  it("highlights the deadline with the days remaining", () => {
    // Recorded deadline is 2026-10-28; the clock says the 21st.
    renderResult();

    expect(screen.getByText("October 28, 2026")).toBeTruthy();
    expect(screen.getByText("7 days left")).toBeTruthy();
  });

  it("says when a deadline has passed", () => {
    renderResult({deadline_date: "2026-10-18"});

    expect(screen.getByText("3 days overdue")).toBeTruthy();
  });

  it("says when a deadline is today", () => {
    renderResult({deadline_date: "2026-10-21"});

    expect(screen.getByText("Due today")).toBeTruthy();
  });

  it("says so plainly when the letter gives no deadline", () => {
    renderResult({deadline_date: null, deadline_description: null});

    expect(screen.getByText("No deadline given")).toBeTruthy();
  });

  it("formats the amount as currency for the locale", () => {
    renderResult();

    expect(screen.getByText("€487.50")).toBeTruthy();
  });

  it("shows the reference number exactly as extracted", () => {
    renderResult();

    expect(screen.getByText(recorded.reference_number!)).toBeTruthy();
  });

  it("lists every action step as a checkbox", () => {
    renderResult();

    expect(screen.getAllByRole("checkbox")).toHaveLength(
      recorded.action_steps.length,
    );
    expect(
      screen.getByText(`0 of ${recorded.action_steps.length} done`),
    ).toBeTruthy();
  });

  it("tracks progress as steps are ticked off", async () => {
    // userEvent drives its own timers; hand it the fake ones.
    const user = userEvent.setup({advanceTimers: vi.advanceTimersByTime});
    renderResult();

    await user.click(screen.getAllByRole("checkbox")[0]);

    expect(
      screen.getByText(`1 of ${recorded.action_steps.length} done`),
    ).toBeTruthy();
  });

  it("translates each risk flag into a sentence", () => {
    renderResult({risk_flags: ["deadline_soon", "money_owed"]});

    expect(screen.getByText("There is a deadline coming up")).toBeTruthy();
    expect(screen.getByText("Money is being asked for")).toBeTruthy();
  });

  it("always shows the disclaimer", () => {
    renderResult();

    expect(screen.getByText(/not legal advice/i)).toBeTruthy();
  });

  it("prefers the streamed summary while one is supplied", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <LetterResult analysis={recorded} summaryOverride="Partial text so far" />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Partial text so far")).toBeTruthy();
    expect(screen.queryByText(recorded.summary)).toBeNull();
  });

  it("omits the amount block when the letter names no amount", () => {
    renderResult({amount_value: null, amount_currency: null});

    expect(screen.queryByText("Amount")).toBeNull();
  });
});
