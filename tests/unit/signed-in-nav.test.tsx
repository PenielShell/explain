import {cleanup, render, screen} from "@testing-library/react";
import {NextIntlClientProvider} from "next-intl";
import {afterEach, describe, expect, it, vi} from "vitest";
import SignedInNav from "@/components/signed-in-nav";
import en from "../../messages/en.json";

let pathname = "/letters";

vi.mock("next/navigation", () => ({useRouter: () => ({push: vi.fn(), refresh: vi.fn()})}));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => pathname,
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function renderNav(at: string) {
  pathname = at;
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <SignedInNav />
    </NextIntlClientProvider>,
  );
}

const archive = () => screen.getByRole("link", {name: /go to my letters/i});
const account = () => screen.getByRole("link", {name: /^account$/i});

afterEach(cleanup);

describe("marking the current page", () => {
  it("marks the archive when reading the archive", () => {
    renderNav("/letters");

    expect(archive().getAttribute("aria-current")).toBe("page");
    expect(account().getAttribute("aria-current")).toBeNull();
  });

  it("marks the account page when on it", () => {
    renderNav("/account");

    expect(account().getAttribute("aria-current")).toBe("page");
    expect(archive().getAttribute("aria-current")).toBeNull();
  });

  it("keeps the archive marked while reading one letter", () => {
    // A reader inside /letters/<id> is still in that section, and losing the
    // mark there would make the bar look like it had forgotten where they are.
    renderNav("/letters/abc-123");

    expect(archive().getAttribute("aria-current")).toBe("page");
  });

  it("keeps the archive marked while explaining a letter", () => {
    renderNav("/letters/new");

    expect(archive().getAttribute("aria-current")).toBe("page");
  });

  it("marks nothing on a page that is neither", () => {
    renderNav("/");

    expect(archive().getAttribute("aria-current")).toBeNull();
    expect(account().getAttribute("aria-current")).toBeNull();
  });

  it("does not mark /accounts-something as the account page", () => {
    // A plain prefix test would. The boundary has to be a path separator.
    renderNav("/accounts-payable");

    expect(account().getAttribute("aria-current")).toBeNull();
  });

  it("shows the state in more than colour alone", () => {
    renderNav("/letters");

    // Colour is not available to a screen reader, and underline style is not
    // available to someone who cannot distinguish the two. aria-current is
    // what carries it for both.
    expect(archive().getAttribute("aria-current")).toBe("page");
    expect(archive().className).toContain("decoration-stamp");
    expect(account().className).toContain("decoration-dotted");
  });
});
