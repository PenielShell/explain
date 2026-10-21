import {expect, test} from "@playwright/test";

/**
 * § 5 DDG requires the imprint to be easily recognisable, directly reachable
 * and permanently available. In practice: a link on every page, and a page
 * that actually loads in both languages.
 */
const PAGES = ["/impressum", "/datenschutz", "/haftungsausschluss"];

test.describe("legal pages", () => {
  test("all three load in both languages", async ({page}) => {
    for (const locale of ["en", "de"]) {
      for (const path of PAGES) {
        const response = await page.goto(`/${locale}${path}`);
        expect(response?.status(), `${locale}${path}`).toBe(200);
        await expect(page.locator("h1")).toBeVisible();
      }
    }
  });

  test("are reachable from every page, not just the home page", async ({page}) => {
    // The legal requirement is "ständig verfügbar": the link has to be on the
    // page a reader is actually on.
    for (const path of ["/en", "/en/letters/new", "/en/sign-in"]) {
      await page.goto(path);
      await expect(
        page.getByRole("link", {name: "Imprint"}),
        `imprint link missing on ${path}`,
      ).toBeVisible();
    }
  });

  test("the German imprint uses the current law, not the repealed TMG", async ({
    page,
  }) => {
    // The TMG was replaced by the DDG on 14 May 2024. Citing § 5 TMG is both
    // wrong and a known Abmahnung risk.
    await page.goto("/de/impressum");

    const body = await page.locator("body").innerText();
    expect(body).toContain("§ 5 DDG");
    expect(body).not.toContain("TMG");
  });

  test("the privacy policy names every processor the app actually calls", async ({
    page,
  }) => {
    await page.goto("/de/datenschutz");
    const body = await page.locator("body").innerText();

    for (const processor of ["Anthropic", "Voyage", "Supabase", "Vercel", "Resend"]) {
      expect(body, `${processor} not disclosed`).toContain(processor);
    }
    // The third-country transfer and the Art. 9 basis are the two points most
    // easily left out, and the two that matter most here.
    expect(body).toContain("Art. 9");
    expect(body).toContain("Art. 46");
    expect(body).toContain("Art. 77");
  });

  test("an unfinished imprint warns and is excluded from search engines", async ({
    page,
  }) => {
    await page.goto("/de/impressum");

    // Scoped to the page's own content: Next injects a route announcer with
    // role="alert" at body level, which would make this ambiguous.
    // While the operator details are placeholders both must hold; once filled
    // in, both flip together.
    const warning = page.locator('main [role="alert"]');
    const robots = page.locator('meta[name="robots"]');

    if (await warning.isVisible()) {
      await expect(robots).toHaveAttribute("content", /noindex/);
    } else {
      await expect(robots).not.toHaveAttribute("content", /noindex/);
    }
  });

  test("the disclaimer refuses to be mistaken for legal advice", async ({page}) => {
    await page.goto("/de/haftungsausschluss");
    const body = await page.locator("body").innerText();

    expect(body).toContain("keine Rechtsberatung");
    expect(body).toContain("Rechtsdienstleistungsgesetz");
  });
});
