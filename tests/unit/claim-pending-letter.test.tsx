import {render, screen, waitFor} from "@testing-library/react";
import {NextIntlClientProvider} from "next-intl";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import ClaimPendingLetter from "@/components/claim-pending-letter";
import en from "../../messages/en.json";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({useRouter: () => ({refresh})}));

function renderClaim() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ClaimPendingLetter />
    </NextIntlClientProvider>,
  );
}

/** A pending letter in local storage, which is what makes this render at all. */
function seedPending() {
  localStorage.setItem(
    "explain.pendingLetter",
    JSON.stringify({
      analysis: {summary: "x", action_steps: []},
      letterTypeKey: "other",
      locale: "en",
      storedAt: Date.now(),
    }),
  );
}

beforeEach(() => {
  refresh.mockClear();
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("the pending-letter notice", () => {
  it("renders nothing when there is no pending letter", () => {
    const {container} = renderClaim();

    expect(container.textContent).toBe("");
  });

  /**
   * This notice renders straight onto the archive page's dark desk, not
   * inside a `.sheet`. `body` sets `color: var(--ink)`, which is close to the
   * desk colour, so a notice with no surface of its own is not merely
   * low-contrast - it is invisible. It has to bring its own paper.
   */
  describe("carries its own surface, because it sits on the desk", () => {
    it("when it has saved the letter", async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({id: "a"}), {status: 201}),
      );
      seedPending();
      renderClaim();

      const status = await waitFor(() => screen.getByRole("status"));

      expect(status.className).toContain("sheet");
      expect(status.className).toContain("text-ink");
      expect(status.textContent).toMatch(/Letter saved/);
    });

    it("when the save failed", async () => {
      vi.mocked(fetch).mockResolvedValue(
        new Response(JSON.stringify({code: "save_failed"}), {status: 500}),
      );
      seedPending();
      renderClaim();

      const alert = await waitFor(() => screen.getByRole("alert"));

      expect(alert.className).toContain("sheet");
      expect(alert.className).toContain("text-ink");
    });
  });

  it("keeps the letter in storage when the save failed, so it can be retried", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({code: "save_failed"}), {status: 500}),
    );
    seedPending();
    renderClaim();

    await waitFor(() => screen.getByRole("alert"));

    expect(localStorage.getItem("explain.pendingLetter")).not.toBeNull();
  });

  it("clears it once saved, so the archive does not claim it twice", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({id: "a"}), {status: 201}),
    );
    seedPending();
    renderClaim();

    await waitFor(() =>
      expect(localStorage.getItem("explain.pendingLetter")).toBeNull(),
    );
  });
});
