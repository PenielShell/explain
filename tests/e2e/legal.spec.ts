import {expect, test, type Page} from "@playwright/test";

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

test.describe("no specimen data", () => {
  // "Remove every dummy data": nothing on a legal page may look like a real
  // detail when it isn't. An invented address is worse than a visible gap,
  // because it reads as finished.
  const FORBIDDEN = [
    "TODO",
    "Lorem",
    "ipsum",
    "example.com",
    "Max Mustermann",
    "Musterstraße",
    "Musterstadt",
    "12345 Musterstadt",
    "ihre-domain",
    "your-domain",
    "XXX",
  ];

  for (const path of ["/de/impressum", "/de/datenschutz", "/de/haftungsausschluss",
                      "/en/impressum", "/en/datenschutz", "/en/haftungsausschluss"]) {
    test(`${path} carries none`, async ({page}) => {
      await page.goto(path);
      const body = await page.locator("main").innerText();

      for (const token of FORBIDDEN) {
        expect(body, `${path} contains "${token}"`).not.toContain(token);
      }
    });
  }
});

test.describe("German standard", () => {
  /**
   * Section headings are styled `text-transform: uppercase`, and `innerText`
   * returns text as rendered - so these compare case-insensitively. Whether a
   * heading is shouted is a design decision; whether it is present is not.
   */
  async function text(page: Page, path: string): Promise<string> {
    await page.goto(path);
    return (await page.locator("main").innerText()).toLowerCase();
  }

  function expectAll(body: string, path: string, phrases: string[]) {
    for (const phrase of phrases) {
      expect(body, `${path} is missing: ${phrase}`).toContain(
        phrase.toLowerCase(),
      );
    }
  }

  test("the imprint covers what § 5 DDG asks for", async ({page}) => {
    const body = await text(page, "/de/impressum");

    expectAll(body, "/de/impressum", [
      "Angaben gemäß § 5 DDG",
      "Diensteanbieter",
      "Kontakt",
      // § 36 VSBG expects a declaration either way, not silence.
      "VSBG",
      "Online-Streitbeilegung",
    ]);
  });

  test("the privacy policy covers the sections a German reviewer expects", async ({
    page,
  }) => {
    const body = await text(page, "/de/datenschutz");

    expectAll(body, "/de/datenschutz", [
      "Verantwortlicher",
      "Server-Logfiles",
      "Besondere Kategorien",
      "Rechtsgrundlagen",
      "Auftragsverarbeiter",
      "Drittländer",
      "Speicherdauer",
      "Cookies",
      "Verschlüsselung",
      "Ihre Rechte",
      "Beschwerderecht",
      "Automatisierte Entscheidungsfindung",
      "Minderjährige",
      "Änderungen",
    ]);
  });

  test("the disclaimer covers liability, links and copyright", async ({page}) => {
    const body = await text(page, "/de/haftungsausschluss");

    expectAll(body, "/de/haftungsausschluss", [
      "Haftung für Inhalte",
      "Haftung für Links",
      "Urheberrecht",
      "§ 7 Abs. 1 DDG",
    ]);
  });
});
