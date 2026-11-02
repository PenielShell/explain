import {expect, test} from "@playwright/test";

test.describe("locale routing", () => {
  test("sends a visitor with no language preference to English", async ({page}) => {
    const response = await page.goto("/");

    expect(new URL(page.url()).pathname).toBe("/en");
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", {name: "Make hard things easy to read"}),
    ).toBeVisible();
  });

  test("serves German directly", async ({page}) => {
    await page.goto("/de");

    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(
      page.getByRole("heading", {name: "Mach Komplexes leicht lesbar"}),
    ).toBeVisible();
  });

  test("formats dates per locale", async ({page}) => {
    // The same instant, written as each locale writes it: visible proof that
    // ICU formatting is wired up, not just that the strings differ.
    await page.goto("/de");
    await expect(page.getByText("13. Oktober 2026")).toBeVisible();

    await page.goto("/en");
    await expect(page.getByText("October 13, 2026")).toBeVisible();
  });

  test("keeps the reader in place when they switch language", async ({page}) => {
    await page.goto("/en");

    await page.getByRole("combobox").selectOption("de");

    await page.waitForURL("**/de");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(
      page.getByRole("heading", {name: "Mach Komplexes leicht lesbar"}),
    ).toBeVisible();
  });

  test("offers every language under its native name", async ({page}) => {
    await page.goto("/en");

    const options = page.getByRole("combobox").locator("option");

    // Endonyms, so a reader recognises their language while the UI is still
    // in one they do not read.
    await expect(options).toHaveText([
      "English",
      "Deutsch",
      "Español",
      "Français",
    ]);
  });
});

test.describe("German browser", () => {
  test.use({locale: "de-DE"});

  test("is negotiated to German from Accept-Language", async ({page}) => {
    await page.goto("/");

    expect(new URL(page.url()).pathname).toBe("/de");
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
  });
});

test.describe("unsupported browser language", () => {
  // Must be a language the app does not serve. This said fr-FR until French
  // was added, at which point it was asserting the opposite of its name.
  test.use({locale: "ja-JP"});

  test("falls back to the default locale", async ({page}) => {
    await page.goto("/");

    expect(new URL(page.url()).pathname).toBe("/en");
  });
});

test.describe("not found", () => {
  test("returns a translated 404 with the right status and lang", async ({page}) => {
    const response = await page.goto("/de/does-not-exist");

    expect(response?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", "de");
    await expect(
      page.getByRole("heading", {name: "Seite nicht gefunden"}),
    ).toBeVisible();
  });

  test("uses English for an unknown path with no locale", async ({page}) => {
    const response = await page.goto("/does-not-exist");

    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", {name: "Page not found"}),
    ).toBeVisible();
  });
});

test.describe("metadata routes", () => {
  // Regression: these are requested by browsers without anyone visiting a
  // page, so a break here is invisible in the UI. `/icon.svg` survived the
  // proxy because of the "contains a dot" rule; `/apple-icon` has no
  // extension, so it was being redirected to /en/apple-icon and 404ing.
  test("are served, not locale-prefixed", async ({request}) => {
    for (const path of ["/icon.svg", "/apple-icon", "/robots.txt", "/sitemap.xml"]) {
      const response = await request.get(path, {maxRedirects: 0});
      expect(response.status(), path).toBe(200);
    }
  });

  test("the icon is an svg and the apple icon is a png", async ({request}) => {
    expect((await request.get("/icon.svg")).headers()["content-type"]).toContain(
      "image/svg+xml",
    );
    expect((await request.get("/apple-icon")).headers()["content-type"]).toContain(
      "image/png",
    );
  });

  test("the page points at both icons", async ({page}) => {
    await page.goto("/en");

    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      "href",
      /icon\.svg/,
    );
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      "href",
      /apple-icon/,
    );
  });
});

test.describe("auth callback", () => {
  // Regression: the magic-link callback lives outside the [locale] segment, so
  // with localePrefix "always" next-intl redirected /auth/confirm to
  // /en/auth/confirm - a route that does not exist - and every sign-in link
  // 404'd. `/auth` is excluded from the proxy matcher to prevent that.
  test("is not locale-prefixed by the proxy", async ({request}) => {
    const response = await request.get(
      "/auth/confirm?code=not-a-real-code&locale=en&next=%2Fletters",
      {maxRedirects: 0},
    );

    // It must reach the route and be handled, not bounced to a locale path.
    expect(response.status()).toBe(307);
    expect(response.headers().location).not.toContain("/auth/confirm");
    expect(response.headers().location).toContain("/en/sign-in");
  });

  test("never 404s, whatever the link carries", async ({request}) => {
    for (const query of [
      "",
      "?code=bad",
      "?token_hash=bad&type=email",
      "?locale=de",
    ]) {
      const response = await request.get(`/auth/confirm${query}`, {
        maxRedirects: 0,
      });
      expect(response.status(), query).not.toBe(404);
    }
  });

  test("sends a failed link back in its own locale", async ({request}) => {
    const response = await request.get("/auth/confirm?code=bad&locale=de", {
      maxRedirects: 0,
    });

    expect(response.headers().location).toContain("/de/sign-in");
  });

  test("a signed-out visitor is sent to sign in, not shown an empty archive", async ({
    page,
  }) => {
    await page.goto("/en/letters");

    await expect(page).toHaveURL(/\/en\/sign-in/);
  });
});
