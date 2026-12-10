import {expect, test, type Page} from "@playwright/test";

/**
 * A sign-in link has to work wherever it lands.
 *
 * Supabase builds the link, and it only honours the `emailRedirectTo` the app
 * asks for when that URL is in the project's allowed redirect list. Otherwise
 * it silently falls back to the Site URL - which drops the reader on the start
 * page with `?code=...` still in the query string and no session. The page
 * looks completely normal, so the link appears to do nothing at all.
 *
 * `src/proxy.ts` forwards any stray code to the callback. These codes are
 * invalid, so the exchange fails and the reader ends on the sign-in page with
 * an error: proof the code was picked up and acted on rather than ignored.
 */
test.describe("a sign-in code on the wrong path", () => {
  test("is forwarded from the start page to the callback", async ({page}) => {
    await page.goto("/en?code=cdc902b7-7264-468f-8a18-f46f605a75f5");

    await page.waitForURL(/\/en\/sign-in\?error=/);
    expect(page.url()).toContain("/en/sign-in");
  });

  test("keeps the reader's language", async ({page}) => {
    await page.goto("/de?code=cdc902b7-7264-468f-8a18-f46f605a75f5");

    await page.waitForURL(/\/de\/sign-in\?error=/);
    expect(page.url()).toContain("/de/sign-in");
  });

  test("is forwarded from a deeper page too", async ({page}) => {
    await page.goto("/en/letters/new?code=cdc902b7-7264-468f-8a18-f46f605a75f5");

    await page.waitForURL(/\/en\/sign-in\?error=/);
  });

  test("handles the older token_hash link shape", async ({page}) => {
    // Dashboard-generated links and some email templates still send this.
    // It lands on the expired page rather than the sign-in form: Supabase
    // answers a bad token_hash with "Email link is invalid or has expired",
    // and of those two an expired link is far the likelier.
    await page.goto("/en?token_hash=abc123&type=magiclink");

    await page.waitForURL(/\/en\/link-expired/);
  });

  test("an unprefixed link is forwarded before the locale redirect", async ({
    page,
  }) => {
    // Supabase's Site URL fallback usually has no locale prefix at all.
    await page.goto("/?code=cdc902b7-7264-468f-8a18-f46f605a75f5");

    await page.waitForURL(/\/sign-in\?error=/);
  });
});

test.describe("ordinary navigation", () => {
  test("a page with no code is left alone", async ({page}) => {
    // The guard above must not interfere with normal requests.
    await page.goto("/en");

    await expect(
      page.getByRole("heading", {name: "Make hard things easy to read"}),
    ).toBeVisible();
    expect(page.url()).not.toContain("sign-in");
  });

  test("an unrelated query parameter is left alone", async ({page}) => {
    await page.goto("/en?ref=newsletter");

    expect(page.url()).toContain("ref=newsletter");
    expect(page.url()).not.toContain("sign-in");
  });
});

test.describe("an expired sign-in link", () => {
  // The stamp the magic-link route puts on the callback URL; anything older
  // than the window is refused before Supabase is called at all.
  const longAgo = Date.parse("2020-01-01T00:00:00Z");

  test("lands on a page that says so, not the sign-in form", async ({page}) => {
    await page.goto(`/auth/confirm?code=abc123&locale=en&t=${longAgo}`);

    await page.waitForURL(/\/en\/link-expired/);
    await expect(
      page.getByRole("heading", {name: /expired/i}),
    ).toBeVisible();
  });

  test("says how long a link lasts", async ({page}) => {
    await page.goto(`/en/link-expired`);

    // The number comes from MAGIC_LINK_TTL_MINUTES, so this asserts the page
    // states a window rather than asserting one particular value.
    await expect(page.getByText(/\d+ minutes/)).toBeVisible();
  });

  test("offers a fresh link, keeping where the reader was headed", async ({
    page,
  }) => {
    await page.goto(
      `/auth/confirm?code=abc123&locale=en&next=%2Fletters&t=${longAgo}`,
    );
    await page.waitForURL(/\/en\/link-expired/);

    await page.getByRole("link", {name: /new link/i}).click();

    await page.waitForURL(/\/en\/sign-in/);
    expect(page.url()).toContain("next=%2Fletters");
  });

  test("keeps the reader's language", async ({page}) => {
    await page.goto(`/auth/confirm?code=abc123&locale=de&t=${longAgo}`);

    await page.waitForURL(/\/de\/link-expired/);
    await expect(
      page.getByRole("heading", {name: /abgelaufen/i}),
    ).toBeVisible();
  });

  test("a link inside the window is not treated as expired", async ({page}) => {
    // It still fails - the code is invented - but it must fail as a broken
    // link, not as an expired one, or the page would lie about why.
    await page.goto(`/auth/confirm?code=abc123&locale=en&t=${Date.now()}`);

    await page.waitForURL(/\/en\/(sign-in|link-expired)/);
    expect(page.url()).toContain("/en/sign-in");
  });

  test("is kept out of search results", async ({page}) => {
    await page.goto("/en/link-expired");

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });
});

test.describe("a link Supabase rejected itself", () => {
  // Supabase can refuse a link before the app sees it, and then appends the
  // reason to the Site URL. This is the exact URL a real expired link
  // produced, hash fragment and all.
  const EXPIRED =
    "?error=access_denied&error_code=otp_expired" +
    "&error_description=Email+link+is+invalid+or+has+expired";

  test("reaches the expired page rather than the start page", async ({page}) => {
    await page.goto(`/en${EXPIRED}`);

    await page.waitForURL(/\/en\/link-expired/);
    await expect(page.getByRole("heading", {name: /expired/i})).toBeVisible();
  });

  test("drops the error parameters from the address", async ({page}) => {
    await page.goto(`/en${EXPIRED}`);
    await page.waitForURL(/\/en\/link-expired/);

    // They explained nothing to the reader and should not be carried along.
    expect(page.url()).not.toContain("error_code");
    expect(page.url()).not.toContain("access_denied");
  });

  test("keeps the reader's language", async ({page}) => {
    await page.goto(`/de${EXPIRED}`);

    await page.waitForURL(/\/de\/link-expired/);
    await expect(page.getByRole("heading", {name: /abgelaufen/i})).toBeVisible();
  });

  test("works on the unprefixed path too", async ({page}) => {
    await page.goto(`/${EXPIRED}`);

    await page.waitForURL(/\/link-expired/);
  });

  test("sends a non-expiry rejection to the sign-in form", async ({page}) => {
    await page.goto(
      "/en?error=server_error&error_code=unexpected_failure" +
        "&error_description=Database+error+granting+user",
    );

    await page.waitForURL(/\/en\/sign-in/);
    expect(page.url()).toContain("error=link");
  });

  test("leaves the app's own sign-in error alone", async ({page}) => {
    // `/sign-in?error=link` is ours. Catching it here would loop forever.
    await page.goto("/en/sign-in?error=link");

    // Scoped to main: Next's route announcer is also role="alert".
    await expect(page.locator('main [role="alert"]')).toBeVisible();
    expect(page.url()).toContain("/en/sign-in?error=link");
  });
});

test.describe("telling a broken link from the wrong browser", () => {
  const alert = (page: Page) => page.locator('main [role="alert"]');

  test("a PKCE code with no verifier blames the browser, not expiry", async ({
    page,
  }) => {
    // Supabase answers this with "PKCE code verifier not found in storage":
    // the link was opened somewhere other than where it was requested. Saying
    // it expired would send the reader round the same loop for ever, because
    // a fresh link fails identically until they change where they open it.
    await page.goto("/auth/confirm?code=abc123&locale=en");

    await page.waitForURL(/\/en\/sign-in\?error=browser/);
    await expect(alert(page)).toContainText(/different browser or app/i);
    await expect(alert(page)).not.toContainText(/expired/i);
  });

  test("an unexplained failure still says it may have expired", async ({
    page,
  }) => {
    await page.goto("/en/sign-in?error=link");

    await expect(alert(page)).toContainText(/already have been used|expired/i);
  });

  test("the wrong-browser message says what to do about it", async ({page}) => {
    await page.goto("/en/sign-in?error=browser");

    // Useless without the remedy: open it in the browser you asked from.
    await expect(alert(page)).toContainText(/open it in that browser/i);
  });

  test("it is translated", async ({page}) => {
    await page.goto("/de/sign-in?error=browser");

    await expect(alert(page)).toContainText(/anderen Browser/i);
    expect(await page.locator("main").innerText()).not.toMatch(
      /AuthError\.[a-z]/i,
    );
  });

  test("an unknown error value shows no alert at all", async ({page}) => {
    // Only the two codes the callback actually emits are honoured, so a
    // stray parameter cannot put an alarming notice on the form.
    await page.goto("/en/sign-in?error=whatever");

    await expect(alert(page)).toHaveCount(0);
  });
});
