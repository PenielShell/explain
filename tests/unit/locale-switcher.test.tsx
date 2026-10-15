import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {NextIntlClientProvider} from "next-intl";
import {beforeEach, describe, expect, it, vi} from "vitest";
import LocaleSwitcher from "@/components/locale-switcher";
import de from "../../messages/de.json";
import en from "../../messages/en.json";

const replace = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/features",
  useRouter: () => ({replace}),
}));

function renderSwitcher(locale: "en" | "de") {
  return render(
    <NextIntlClientProvider locale={locale} messages={locale === "de" ? de : en}>
      <LocaleSwitcher />
    </NextIntlClientProvider>,
  );
}

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    replace.mockClear();
  });

  it("offers every configured locale under its own native name", () => {
    // Endonyms on purpose: a German-only reader has to recognise their
    // language while the UI is still in English.
    renderSwitcher("en");

    const options = screen.getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "English",
      "Deutsch",
    ]);
  });

  it("names the languages identically in the German UI", () => {
    renderSwitcher("de");

    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["English", "Deutsch"]);
  });

  it("preselects the active locale", () => {
    renderSwitcher("de");

    expect(screen.getByRole("combobox")).toHaveProperty("value", "de");
  });

  it("labels the control for screen readers", () => {
    renderSwitcher("en");

    expect(screen.getByText("Language")).toBeTruthy();
  });

  it("switches locale while staying on the current path", async () => {
    renderSwitcher("en");

    await userEvent.selectOptions(screen.getByRole("combobox"), "de");

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/features", {locale: "de"});
  });

  it("does not navigate when the active locale is reselected", async () => {
    renderSwitcher("en");

    await userEvent.selectOptions(screen.getByRole("combobox"), "en");

    expect(replace).not.toHaveBeenCalled();
  });
});
