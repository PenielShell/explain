import {expect, test, type Page} from "@playwright/test";

/**
 * Signing in and opening an account with a password.
 *
 * Every request is intercepted. Hitting the real endpoints would create
 * accounts in the live project and spend the sign-up email rate limit, and the
 * thing worth testing here is the form's behaviour, not Supabase's.
 */
const json = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  body: JSON.stringify(body),
});

async function fill(page: Page, email: string, password: string) {
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
}

const alert = (page: Page) => page.locator('main [role="alert"]');

test.describe("the sign-in page", () => {
  test("offers both ways in", async ({page}) => {
    await page.goto("/en/sign-in");

    await expect(
      page.getByRole("button", {name: /with a password/i}),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {name: /with an email link/i}),
    ).toBeVisible();
  });

  test("starts on the password form", async ({page}) => {
    await page.goto("/en/sign-in");

    await expect(page.getByLabel(/password/i)).toBeVisible();
  });

  test("starts on the link form for a reader sent here by a failed link", async ({
    page,
  }) => {
    // They arrived because a link did not work, so that is the method in hand.
    await page.goto("/en/sign-in?error=link");

    await expect(page.getByLabel(/password/i)).toHaveCount(0);
    await expect(alert(page)).toBeVisible();
  });

  test("switches to the link form and back", async ({page}) => {
    await page.goto("/en/sign-in");

    await page.getByRole("button", {name: /with an email link/i}).click();
    await expect(page.getByLabel(/password/i)).toHaveCount(0);

    await page.getByRole("button", {name: /with a password/i}).click();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });
});

test.describe("signing in with a password", () => {
  test("goes to the archive when it works", async ({page}) => {
    await page.route("**/api/auth/sign-in", (route) =>
      route.fulfill(json({signedIn: true, next: "/letters"})),
    );
    await page.goto("/en/sign-in");

    await fill(page, "reader@example.org", "korrekt-pferd-batterie");
    await page.getByRole("button", {name: /^sign in$/i}).last().click();

    await page.waitForURL(/\/en\/letters/);
  });

  test("says so when the credentials do not match", async ({page}) => {
    await page.route("**/api/auth/sign-in", (route) =>
      route.fulfill(json({code: "invalid_credentials"}, 401)),
    );
    await page.goto("/en/sign-in");

    await fill(page, "reader@example.org", "wrong-password-here");
    await page.getByRole("button", {name: /^sign in$/i}).last().click();

    await expect(alert(page)).toContainText(/do not match/i);
  });

  test("does not reveal whether the address has an account", async ({page}) => {
    // The message must be the same either way, or the form becomes a way to
    // find out who is registered here.
    await page.route("**/api/auth/sign-in", (route) =>
      route.fulfill(json({code: "invalid_credentials"}, 401)),
    );
    await page.goto("/en/sign-in");

    await fill(page, "nobody@example.org", "whatever-it-is");
    await page.getByRole("button", {name: /^sign in$/i}).last().click();
    const unknown = await alert(page).innerText();

    await page.goto("/en/sign-in");
    await fill(page, "reader@example.org", "wrong-password-here");
    await page.getByRole("button", {name: /^sign in$/i}).last().click();
    const wrongPassword = await alert(page).innerText();

    expect(unknown).toBe(wrongPassword);
  });

  test("points an unconfirmed account at its confirmation email", async ({
    page,
  }) => {
    await page.route("**/api/auth/sign-in", (route) =>
      route.fulfill(json({code: "email_not_confirmed"}, 403)),
    );
    await page.goto("/en/sign-in");

    await fill(page, "reader@example.org", "korrekt-pferd-batterie");
    await page.getByRole("button", {name: /^sign in$/i}).last().click();

    await expect(alert(page)).toContainText(/not confirmed/i);
  });

  test("does not check the password policy when signing in", async ({page}) => {
    // An existing password may predate these rules. Refusing to send it would
    // lock its owner out of their own account.
    let reached = false;
    await page.route("**/api/auth/sign-in", (route) => {
      reached = true;
      return route.fulfill(json({code: "invalid_credentials"}, 401));
    });
    await page.goto("/en/sign-in");

    await fill(page, "reader@example.org", "short");
    await page.getByRole("button", {name: /^sign in$/i}).last().click();

    await expect(alert(page)).toBeVisible();
    expect(reached, "the request should have been sent anyway").toBe(true);
  });
});

test.describe("creating an account", () => {
  async function openSignUp(page: Page) {
    await page.goto("/en/sign-in");
    await page.getByRole("button", {name: /create account/i}).first().click();
  }

  test("asks for confirmation by email", async ({page}) => {
    await page.route("**/api/auth/sign-up", (route) =>
      route.fulfill(json({confirmationSent: true})),
    );
    await openSignUp(page);

    await fill(page, "new@example.org", "korrekt-pferd-batterie");
    await page.getByRole("button", {name: /create account/i}).last().click();

    const status = page.getByRole("status");
    await expect(status).toContainText("new@example.org");
    await expect(status).toContainText(/confirmation link/i);
    // Supabase answers an address that already has an account exactly the
    // same way, and sends nothing. Without this the reader is left waiting
    // for an email that was never sent.
    await expect(status).toContainText(/already have an account/i);
    await expect(status).toContainText(/sign in with your password/i);
  });

  test("refuses a short password before sending anything", async ({page}) => {
    let reached = false;
    await page.route("**/api/auth/sign-up", (route) => {
      reached = true;
      return route.fulfill(json({confirmationSent: true}));
    });
    await openSignUp(page);

    await fill(page, "new@example.org", "short");
    await page.getByRole("button", {name: /create account/i}).last().click();

    await expect(alert(page)).toContainText(/too short/i);
    expect(reached, "nothing should have been sent").toBe(false);
  });

  test("refuses an obvious password", async ({page}) => {
    await openSignUp(page);

    await fill(page, "new@example.org", "password123");
    await page.getByRole("button", {name: /create account/i}).last().click();

    await expect(alert(page)).toContainText(/too easy to guess/i);
  });

  test("signs in directly when confirmation is switched off", async ({page}) => {
    await page.route("**/api/auth/sign-up", (route) =>
      route.fulfill(json({signedIn: true, next: "/letters"})),
    );
    await openSignUp(page);

    await fill(page, "new@example.org", "korrekt-pferd-batterie");
    await page.getByRole("button", {name: /create account/i}).last().click();

    await page.waitForURL(/\/en\/letters/);
  });

  test("clears a failure when switching back to signing in", async ({page}) => {
    await openSignUp(page);

    await fill(page, "new@example.org", "short");
    await page.getByRole("button", {name: /create account/i}).last().click();
    await expect(alert(page)).toBeVisible();

    await page.getByRole("button", {name: /^sign in$/i}).first().click();

    // A complaint about creating an account says nothing about signing in.
    await expect(alert(page)).toHaveCount(0);
  });
});

test.describe("the password field", () => {
  test("is masked, and can be revealed", async ({page}) => {
    await page.goto("/en/sign-in");
    const field = page.getByLabel(/password/i);

    await expect(field).toHaveAttribute("type", "password");

    await page.getByRole("button", {name: /show password/i}).click();
    await expect(field).toHaveAttribute("type", "text");

    await page.getByRole("button", {name: /hide password/i}).click();
    await expect(field).toHaveAttribute("type", "password");
  });

  test("tells a password manager which password it wants", async ({page}) => {
    await page.goto("/en/sign-in");

    await expect(page.getByLabel(/password/i)).toHaveAttribute(
      "autocomplete",
      "current-password",
    );

    await page.getByRole("button", {name: /create account/i}).first().click();

    await expect(page.getByLabel(/password/i)).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });
});

test.describe("in German", () => {
  test("the whole form is translated", async ({page}) => {
    await page.goto("/de/sign-in");

    await expect(
      page.getByRole("button", {name: "Mit Passwort"}),
    ).toBeVisible();
    await expect(page.getByLabel("Ihr Passwort")).toBeVisible();
    // A key path rendered as copy would show up as a dotted identifier.
    expect(await page.locator("main").innerText()).not.toMatch(
      /Password\.[a-z]/i,
    );
  });
});

test.describe("reaching an account from the start page", () => {
  test("the start page offers sign-in and account creation", async ({page}) => {
    await page.goto("/en");

    await expect(page.getByRole("link", {name: /^sign in$/i})).toBeVisible();
    await expect(
      page.getByRole("link", {name: /create an account/i}),
    ).toBeVisible();
  });

  test("create an account lands on the account form, not sign-in", async ({
    page,
  }) => {
    await page.goto("/en");

    await page.getByRole("link", {name: /create an account/i}).click();

    await page.waitForURL(/\/en\/sign-in\?mode=signup/);
    // The promise the link made: the form open on it is account creation.
    await expect(
      page.getByRole("button", {name: /create account/i}).last(),
    ).toBeVisible();
    await expect(page.getByLabel(/password/i)).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  test("sign in from the masthead reaches the password form", async ({page}) => {
    await page.goto("/en");

    await page.getByRole("link", {name: /^sign in$/i}).click();

    await page.waitForURL(/\/en\/sign-in/);
    await expect(page.getByLabel(/password/i)).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
  });

  test("the signup link keeps the reader's language", async ({page}) => {
    await page.goto("/de");

    await page.getByRole("link", {name: /konto anlegen/i}).click();

    await page.waitForURL(/\/de\/sign-in\?mode=signup/);
    await expect(page.getByLabel("Ihr Passwort")).toBeVisible();
  });

  test("a failed link still opens the link form, not signup", async ({page}) => {
    // ?mode=signup is absent here, so the failed-link case keeps precedence.
    await page.goto("/en/sign-in?error=link");

    await expect(page.getByLabel(/password/i)).toHaveCount(0);
  });

  test("but signup wins when both are present", async ({page}) => {
    // Someone who asked to open an account should get that form even if they
    // arrived via a link that had already expired.
    await page.goto("/en/sign-in?error=link&mode=signup");

    await expect(page.getByLabel(/password/i)).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });
});
