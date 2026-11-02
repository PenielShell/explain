import {cleanup, render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {NextIntlClientProvider} from "next-intl";
import {beforeEach, describe, expect, it, vi} from "vitest";
import LocaleSwitcher from "@/components/locale-switcher";
import {routing} from "@/i18n/routing";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import fr from "../../messages/fr.json";

const CATALOGUES = {en, de, es, fr} as const;

const replace = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/features",
  useRouter: () => ({replace}),
}));

function renderSwitcher(locale: keyof typeof CATALOGUES) {
  return render(
    <NextIntlClientProvider locale={locale} messages={CATALOGUES[locale]}>
      <LocaleSwitcher />
    </NextIntlClientProvider>,
  );
}

describe("LocaleSwitcher", () => {
  beforeEach(() => {
    replace.mockClear();
  });

  // Endonyms: a reader has to recognise their own language while the UI is
  // still in a language they do not read. Derived from the routing config and
  // the catalogue rather than hard-coded, so adding a language is one edit.
  const ENDONYMS: Record<string, string> = {
    en: "English",
    de: "Deutsch",
    es: "Español",
    fr: "Français",
  };
  const expected = routing.locales.map((locale) => ENDONYMS[locale]);

  it("offers every configured locale under its own native name", () => {
    renderSwitcher("en");

    const options = screen.getAllByRole("option");

    expect(options).toHaveLength(routing.locales.length);
    expect(options.map((option) => option.textContent)).toEqual(expected);
  });

  it("names every configured locale, with none left unnamed", () => {
    // A locale with no branch in the ICU select falls through to "Unknown",
    // which is how a language disappears from the switcher it belongs in.
    renderSwitcher("en");

    const names = screen
      .getAllByRole("option")
      .map((option) => option.textContent);

    expect(names).not.toContain("Unknown");
    expect(routing.locales.every((locale) => ENDONYMS[locale])).toBe(true);
  });

  it("names the languages identically in every UI language", () => {
    for (const locale of routing.locales) {
      cleanup();
      renderSwitcher(locale as keyof typeof CATALOGUES);

      expect(
        screen.getAllByRole("option").map((option) => option.textContent),
        `the switcher reads differently in ${locale}`,
      ).toEqual(expected);
    }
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
