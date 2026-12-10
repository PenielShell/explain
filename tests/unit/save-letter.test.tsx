import {readFileSync} from "node:fs";
import {join} from "node:path";
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {NextIntlClientProvider} from "next-intl";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import SaveLetter from "@/components/save-letter";
import type {LetterAnalysis} from "@/lib/letter-analysis";
import en from "../../messages/en.json";

const analysis = JSON.parse(
  readFileSync(
    join(process.cwd(), "tests/fixtures/analysis/de-jobcenter-request.json"),
    "utf8",
  ),
).analysis as LetterAnalysis;

const refresh = vi.fn();

// Both are mocked so neither real module is resolved: `@/i18n/navigation`
// pulls in next-intl's client navigation, which imports `next/navigation`,
// and that only resolves through a bundler alias Next provides and vitest
// does not. The locale-switcher test mocks the same wrapper for the same
// reason.
vi.mock("next/navigation", () => ({useRouter: () => ({refresh})}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string | {pathname: string};
    children: React.ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : href.pathname} {...rest}>
      {children}
    </a>
  ),
}));

function renderSave(signedIn?: boolean) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <SaveLetter analysis={analysis} letterTypeKey="other" signedIn={signedIn} />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  refresh.mockClear();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("saving a letter while signed out", () => {
  it("asks for an email address, because there is no session to save under", () => {
    renderSave(false);

    expect(screen.getByLabelText(/email/i)).toBeTruthy();
    expect(screen.getByRole("button", {name: /email me a link/i})).toBeTruthy();
  });
});

describe("saving a letter while signed in", () => {
  it("does not ask for an email address again", () => {
    // The bug this covers: a signed-in reader was asked to authenticate a
    // second time, and the letter was never saved.
    renderSave(true);

    expect(screen.queryByLabelText(/email/i)).toBeNull();
    expect(
      screen.queryByRole("button", {name: /email me a link/i}),
    ).toBeNull();
  });

  it("offers a plain save instead", () => {
    renderSave(true);

    expect(screen.getByRole("button", {name: /save to my letters/i})).toBeTruthy();
  });

  it("writes the letter straight to the archive", async () => {
    const fetchMock = vi
      .mocked(fetch)
      .mockResolvedValue(new Response(JSON.stringify({id: "abc"}), {status: 201}));
    renderSave(true);

    await userEvent.click(screen.getByRole("button", {name: /save to my letters/i}));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/letters");
    expect(init?.method).toBe("POST");
    // Not the magic-link route: no email should be sent for someone already in.
    expect(String(url)).not.toContain("magic-link");
  });

  it("confirms it saved, and offers the archive", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({id: "abc"}), {status: 201}),
    );
    renderSave(true);

    await userEvent.click(screen.getByRole("button", {name: /save to my letters/i}));

    await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
    expect(screen.getByRole("status").textContent).toMatch(/saved/i);
    expect(screen.getByRole("link", {name: /go to my letters/i})).toBeTruthy();
  });

  it("refreshes, so the archive it links to includes the new letter", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({id: "abc"}), {status: 201}),
    );
    renderSave(true);

    await userEvent.click(screen.getByRole("button", {name: /save to my letters/i}));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("says so when the save fails, rather than claiming success", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({code: "save_failed"}), {status: 500}),
    );
    renderSave(true);

    await userEvent.click(screen.getByRole("button", {name: /save to my letters/i}));

    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    expect(screen.getByRole("alert").textContent).toMatch(/couldn't save/i);
  });

  describe("the pending-letter slot", () => {
    const PENDING = "explain.pendingLetter";

    const seed = (analysisValue: unknown) =>
      localStorage.setItem(
        PENDING,
        JSON.stringify({
          analysis: analysisValue,
          letterTypeKey: "other",
          locale: "en",
          storedAt: Date.now(),
        }),
      );

    afterEach(() => localStorage.clear());

    it("leaves a different letter alone", async () => {
      // The slot is shared with the signed-out flow, and
      // ClaimPendingLetter keeps a letter there when its save fails so it
      // can be retried. Saving an unrelated letter directly must not throw
      // that away - it was never saved anywhere.
      seed({summary: "a completely different letter", action_steps: []});
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({id: "abc"}), {status: 201}),
      );
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );

      await waitFor(() => expect(screen.getByRole("status")).toBeTruthy());
      expect(localStorage.getItem(PENDING)).not.toBeNull();
    });

    it("clears it when it holds the very letter just saved", async () => {
      // Otherwise the archive would claim it a second time and the reader
      // would find the same letter twice.
      seed(analysis);
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({id: "abc"}), {status: 201}),
      );
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );

      await waitFor(() => expect(localStorage.getItem(PENDING)).toBeNull());
    });

    it("leaves it alone when the save failed", async () => {
      seed({summary: "a completely different letter", action_steps: []});
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({code: "save_failed"}), {status: 500}),
      );
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );

      await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
      expect(localStorage.getItem(PENDING)).not.toBeNull();
    });
  });

  describe("when the session has gone", () => {
    // requireUser answers 401 once a session expires or is revoked in
    // another tab. signedIn is a prop fixed at render, so without this the
    // reader is left pressing a button that can never succeed, and the
    // analysis only exists in memory.
    const unauthorised = () =>
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({error: "Unauthorized."}), {status: 401}),
      );

    afterEach(() => localStorage.clear());

    it("says what happened rather than a generic failure", async () => {
      unauthorised();
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );

      await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
      expect(screen.getByRole("alert").textContent).toMatch(/session ended/i);
    });

    it("offers the sign-in form instead of the dead button", async () => {
      unauthorised();
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );

      await waitFor(() => expect(screen.getByLabelText(/email/i)).toBeTruthy());
      expect(
        screen.queryByRole("button", {name: /save to my letters/i}),
      ).toBeNull();
    });

    it("does not touch a letter someone else is holding", async () => {
      // The slot holds one letter and ClaimPendingLetter may be keeping an
      // earlier one for retry. Writing on a 401 - before the reader has
      // chosen anything - would destroy it. This was a regression in the
      // first fix for this 401 path.
      localStorage.setItem(
        "explain.pendingLetter",
        JSON.stringify({
          analysis: {summary: "an earlier letter awaiting retry", action_steps: []},
          letterTypeKey: "other",
          locale: "en",
          storedAt: Date.now(),
        }),
      );
      unauthorised();
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );

      await waitFor(() => expect(screen.getByLabelText(/email/i)).toBeTruthy());
      const held = JSON.parse(
        localStorage.getItem("explain.pendingLetter") ?? "{}",
      );
      expect(held.analysis?.summary).toBe("an earlier letter awaiting retry");
    });

    it("stores the letter once the reader submits the sign-in form", async () => {
      // Replacing what is in the slot is their decision, taken here.
      unauthorised();
      renderSave(true);

      await userEvent.click(
        screen.getByRole("button", {name: /save to my letters/i}),
      );
      await waitFor(() => expect(screen.getByLabelText(/email/i)).toBeTruthy());

      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({sent: true}), {status: 200}),
      );
      await userEvent.type(screen.getByLabelText(/email/i), "reader@example.org");
      await userEvent.click(
        screen.getByRole("button", {name: /email me a link/i}),
      );

      await waitFor(() =>
        expect(localStorage.getItem("explain.pendingLetter")).not.toBeNull(),
      );
    });
  });

  it("can be dismissed", async () => {
    const {container} = renderSave(true);

    await userEvent.click(screen.getByRole("button", {name: /not now/i}));

    expect(container.textContent).toBe("");
  });
});
